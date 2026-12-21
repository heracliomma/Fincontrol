package io.github.heracliomma.vitacontrol;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

public final class MainActivity extends Activity {
    private static final String HOST = "heracliomma.github.io";
    private static final String HOME = "https://" + HOST + "/Fincontrol/";
    private static final int OPEN = 10, SAVE = 11;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private WebView view;
    private LinearLayout offline;
    private ValueCallback<Uri[]> fileResult;
    private WebMessagePort documents;
    private boolean saving, failed;
    private long remaining;
    private OutputStream output;

    private static boolean trusted(Uri u) {
        return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getEncodedAuthority())
            && ("/Fincontrol/".equals(u.getEncodedPath()) || "/Fincontrol/index.html".equals(u.getEncodedPath()));
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        FrameLayout root = new FrameLayout(this);
        root.setOnApplyWindowInsetsListener((v,i) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets p = i.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(p.left,p.top,p.right,p.bottom);
            } else v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),
                    i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i;
        });
        view = new WebView(this);
        root.addView(view);
        offline = new LinearLayout(this);
        offline.setOrientation(LinearLayout.VERTICAL);
        offline.setGravity(Gravity.CENTER);
        offline.setPadding(48,48,48,48);
        TextView hint = new TextView(this);
        hint.setText(R.string.unavailable);
        hint.setTextSize(18);
        hint.setGravity(Gravity.CENTER);
        offline.addView(hint);
        Button retry = new Button(this);
        retry.setText(R.string.retry);
        retry.setOnClickListener(v -> view.loadUrl(HOME));
        offline.addView(retry);
        offline.setVisibility(View.GONE);
        root.addView(offline);
        setContentView(root);

        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setGeolocationEnabled(false);
        s.setSafeBrowsingEnabled(true);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        CookieManager.getInstance().setAcceptThirdPartyCookies(view,false);
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                Uri u=r.getUrl();
                if (r.isForMainFrame() && trusted(u)) return false;
                if (r.isForMainFrame() && r.hasGesture() && "https".equals(u.getScheme()) && u.getUserInfo()==null) {
                    try {startActivity(new Intent(Intent.ACTION_VIEW,u).addCategory(Intent.CATEGORY_BROWSABLE));}
                    catch (ActivityNotFoundException e) {notice(R.string.no_browser);}
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
                if (r.isForMainFrame() && !trusted(r.getUrl()))
                    return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
                return null;
            }
            @Override public void onPageStarted(WebView w,String url,android.graphics.Bitmap b) {
                closeDocuments();
                failed=false;
                if (!trusted(Uri.parse(url))) {w.stopLoading();fail();}
            }
            @Override public void onReceivedError(WebView w, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) fail();
            }
            @Override public void onReceivedHttpError(WebView w, WebResourceRequest r, WebResourceResponse e) {
                if (r.isForMainFrame()) fail();
            }
            @Override public void onPageFinished(WebView w,String url) {
                if (failed || !trusted(Uri.parse(url)) || !url.equals(w.getUrl()) || documents!=null) return;
                offline.setVisibility(View.GONE);
                w.setVisibility(View.VISIBLE);
                connectDocuments();
            }
        });
        view.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> callback,FileChooserParams options) {
                if(fileResult!=null || !trusted(Uri.parse(w.getUrl()))) return false;
                fileResult=callback;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,options.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try {startActivityForResult(i,OPEN);}
                catch(ActivityNotFoundException e){fileResult=null;callback.onReceiveValue(null);notice(R.string.no_picker);}
                return true;
            }
        });
        if (Build.VERSION.SDK_INT>=33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        view.loadUrl(HOME);
    }

    private void back() {
        view.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(!d)return false;d.close();return true})()",
            handled->{if(!"true".equals(handled))moveTaskToBack(true);});
    }
    @Override public void onBackPressed(){back();}
    @Override protected void onPause(){view.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();view.onResume();}
    @Override protected void onDestroy(){
        closeDocuments();
        if(fileResult!=null) fileResult.onReceiveValue(null);
        io.shutdown();
        view.destroy();
        super.onDestroy();
    }
    private void notice(int id){Toast.makeText(this,id,Toast.LENGTH_LONG).show();}
    private void fail(){failed=true;view.setVisibility(View.GONE);offline.setVisibility(View.VISIBLE);}

    private void connectDocuments(){
        StringBuilder js=new StringBuilder();
        try(BufferedReader reader=new BufferedReader(new InputStreamReader(getAssets().open("exports.js"),StandardCharsets.UTF_8))){
            String line;
            while((line=reader.readLine())!=null)js.append(line).append('\n');
        } catch(IOException e){notice(R.string.save_failed);return;}
        WebMessagePort[] ports=view.createWebMessageChannel();
        documents=ports[0];
        documents.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
            @Override public void onMessage(WebMessagePort port,WebMessage message){
                if(port!=documents)return;
                String data=message.getData();
                if(!saving) chooseDestination(data);
                else if(output!=null) writeChunk(port,data);
            }
        });
        view.evaluateJavascript(js.toString(),ignored->{
            if(documents==ports[0])view.postWebMessage(new WebMessage("vitacontrol.documents.v1",
                new WebMessagePort[]{ports[1]}),Uri.parse("https://"+HOST));
        });
    }
    private void chooseDestination(String data){
        try {
            JSONObject info=new JSONObject(data);
            String name=info.getString("name").replaceAll("[^a-zA-Z0-9_. -]","_");
            remaining=info.getLong("size");
            if(remaining<0 || remaining>128L*1024*1024 || name.length()>180 || !name.matches("(?i).+\\.(json|xlsx|csv|txt|ics|pdf)")){
                complete(false);return;
            }
            String mime=android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(
                name.substring(name.lastIndexOf('.')+1).toLowerCase(java.util.Locale.ROOT));
            Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(mime==null?"application/octet-stream":mime).putExtra(Intent.EXTRA_TITLE,name);
            saving=true;
            startActivityForResult(i,SAVE);
        } catch(Exception e){complete(false);}
    }
    private void writeChunk(WebMessagePort port,String data){
        OutputStream target=output;
        long left=remaining;
        io.execute(()->{
            try {
                if(data==null || data.length()>65536 || data.equals("!"))throw new IOException();
                byte[] b=android.util.Base64.decode(data,android.util.Base64.NO_WRAP);
                if(b.length!=Math.min(left,49152L))throw new IOException();
                target.write(b);
                if(b.length==left)target.close();
                runOnUiThread(()->{
                    if(documents!=port)return;
                    remaining-=b.length;
                    if(remaining==0)complete(true);
                    else port.postMessage(new WebMessage("read"));
                });
            } catch(Exception ex){runOnUiThread(()->{if(documents==port)complete(false);});}
        });
    }
    private void complete(boolean success){
        closeStream();
        notice(success?R.string.saved:R.string.save_failed);
        if(documents!=null)documents.postMessage(new WebMessage(success?"done":"cancel"));
    }
    private void closeStream(){
        OutputStream stream=output;
        output=null;saving=false;
        if(stream!=null)io.execute(()->{try{stream.close();}catch(IOException ignored){}});
    }
    private void closeDocuments(){
        closeStream();
        if(documents!=null){documents.close();documents=null;}
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==OPEN && fileResult!=null){
            ValueCallback<Uri[]> callback=fileResult;fileResult=null;
            Uri[] selected=null;
            if(result==RESULT_OK && data!=null){
                ClipData clip=data.getClipData();
                if(clip!=null){
                    selected=new Uri[clip.getItemCount()];
                    for(int n=0;n<selected.length;n++)selected[n]=clip.getItemAt(n).getUri();
                } else if(data.getData()!=null)selected=new Uri[]{data.getData()};
                if(selected!=null)for(Uri u:selected)if(u==null || !"content".equals(u.getScheme())){selected=null;break;}
            }
            callback.onReceiveValue(selected);
        } else if(code==SAVE && saving && documents!=null){
            Uri target=data==null?null:data.getData();
            if(result!=RESULT_OK || target==null || !"content".equals(target.getScheme())){complete(false);return;}
            try {
                output=getContentResolver().openOutputStream(target,"wt");
                if(output==null)throw new IOException();
                documents.postMessage(new WebMessage("read"));
            } catch(Exception e){complete(false);}
        }
    }
}
