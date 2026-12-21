#define NOMINMAX
#define UNICODE
#define _UNICODE
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shlobj.h>
#include <shellapi.h>
#include <wrl.h>
#include <WebView2.h>
#include <string>
#include <filesystem>
#include <cwchar>
using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;

namespace {
constexpr wchar_t Home[] = L"https://heracliomma.github.io/Fincontrol/";
constexpr wchar_t ClassName[] = L"VitaControlDesktop_01";
constexpr wchar_t RuntimePage[] = L"https://developer.microsoft.com/microsoft-edge/webview2/";
constexpr UINT RetryMessage = WM_APP + 1;
constexpr UINT ExitMessage = WM_APP + 2;
HWND mainWindow = nullptr;
HICON icon = nullptr;
ComPtr<ICoreWebView2Controller> controller;
ComPtr<ICoreWebView2> web;
bool checkingClose = false, loaded = false;
#ifdef VC_TEST
constexpr bool test = true;
#else
constexpr bool test = false;
#endif

bool own(const std::wstring& url) {
    for (auto base : {std::wstring(Home), std::wstring(Home)+L"index.html"}) {
        if (url == base || url.rfind(base+L"?",0)==0 || url.rfind(base+L"#",0)==0) return true;
    }
    return false;
}
void openLink(const std::wstring& url) {
    if (url.rfind(L"https://",0)==0 && url.find_first_of(L"\r\n\"")==std::wstring::npos && !test)
        ShellExecuteW(mainWindow,L"open",url.c_str(),nullptr,nullptr,SW_SHOWNORMAL);
}
void quit(int code) { PostMessageW(mainWindow,ExitMessage,code,0); }
void failed(int code) {
    if (!IsWindow(mainWindow)) return;
    if (!test) {
        if (code==2) {
            if (MessageBoxW(mainWindow,L"Não foi possível iniciar o Microsoft Edge WebView2. Deseja abrir a página oficial da Microsoft para instalar ou reparar o componente?",L"VitaControl",MB_YESNO|MB_ICONWARNING)==IDYES)
                openLink(RuntimePage);
        } else MessageBoxW(mainWindow,L"Não foi possível abrir o VitaControl. Verifique se há espaço disponível e tente novamente.",L"VitaControl",MB_OK|MB_ICONERROR);
    }
    quit(code);
}
void fit() {
    if (!controller) return;
    RECT area{};GetClientRect(mainWindow,&area);
    controller->put_Bounds(area);
}
void connectView() {
    ComPtr<ICoreWebView2Settings> settings;
    if (SUCCEEDED(web->get_Settings(&settings))) {
        settings->put_IsStatusBarEnabled(FALSE);
        settings->put_IsWebMessageEnabled(FALSE);
        settings->put_AreDevToolsEnabled(FALSE);
        settings->put_AreHostObjectsAllowed(FALSE);
    }
    EventRegistrationToken token{};
    web->add_NavigationStarting(Callback<ICoreWebView2NavigationStartingEventHandler>(
        [](ICoreWebView2*, ICoreWebView2NavigationStartingEventArgs* e)->HRESULT{
            LPWSTR raw=nullptr;e->get_Uri(&raw);
            std::wstring url=raw?raw:L"";CoTaskMemFree(raw);
            if(!own(url)){
                e->put_Cancel(TRUE);
                BOOL user=FALSE;e->get_IsUserInitiated(&user);
                if(user)openLink(url);
            }
            return S_OK;
        }).Get(),&token);
    web->add_NewWindowRequested(Callback<ICoreWebView2NewWindowRequestedEventHandler>(
        [](ICoreWebView2*,ICoreWebView2NewWindowRequestedEventArgs* e)->HRESULT{
            e->put_Handled(TRUE);
            LPWSTR raw=nullptr;BOOL user=FALSE;
            e->get_Uri(&raw);e->get_IsUserInitiated(&user);
            if(raw&&user)openLink(raw);
            CoTaskMemFree(raw);
            return S_OK;
        }).Get(),&token);
    web->add_NavigationCompleted(Callback<ICoreWebView2NavigationCompletedEventHandler>(
        [](ICoreWebView2* sender, ICoreWebView2NavigationCompletedEventArgs* e)->HRESULT{
            BOOL ok=FALSE;e->get_IsSuccess(&ok);
            COREWEBVIEW2_WEB_ERROR_STATUS error{};e->get_WebErrorStatus(&error);
            if (!ok && error==COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED) return S_OK;
            if (!ok) {PostMessageW(mainWindow,RetryMessage,0,0);return S_OK;}
            #ifdef VC_TEST
            const auto js=LR"JS((()=>!!(document.getElementById("loginForm37") && window.VCSecurity42 && typeof VCSync46!=="undefined"))())JS";
            #else
            const auto js=LR"JS((()=>{
                if(!document.body || !document.title.includes("VitaControl")) return false;
                document.documentElement.setAttribute('data-vc-installed','');
                return true;
            })())JS";
            #endif
            sender->ExecuteScript(js,Callback<ICoreWebView2ExecuteScriptCompletedHandler>(
                [](HRESULT hr,LPCWSTR result)->HRESULT{
                    if(!IsWindow(mainWindow))return S_OK;
                    if(FAILED(hr)||!result||wcscmp(result,L"true")!=0) {
                        PostMessageW(mainWindow,RetryMessage,0,0); return S_OK;
                    }
                    loaded=true;
                    controller->put_IsVisible(TRUE);fit();
                    controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
                    if(test)quit(0);
                    return S_OK;
                }).Get());
            return S_OK;
        }).Get(),&token);
    web->add_ProcessFailed(Callback<ICoreWebView2ProcessFailedEventHandler>(
        [](ICoreWebView2*,ICoreWebView2ProcessFailedEventArgs* e)->HRESULT{
            COREWEBVIEW2_PROCESS_FAILED_KIND kind{};e->get_ProcessFailedKind(&kind);
            if(kind==COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED)
                PostMessageW(mainWindow,RetryMessage,0,0);
            if(kind==COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED)quit(6);
            return S_OK;
        }).Get(),&token);
    fit();
    controller->put_IsVisible(FALSE);
    if(FAILED(web->Navigate(Home)))failed(3);
}
void start() {
    PWSTR path=nullptr;
    if(FAILED(SHGetKnownFolderPath(FOLDERID_LocalAppData,KF_FLAG_CREATE,nullptr,&path))){failed(3);return;}
    auto profile=std::filesystem::path(path)/L"VitaControl"/(test?L"SmokeProfile":L"DesktopProfile");
    CoTaskMemFree(path);
    std::error_code error;
    std::filesystem::create_directories(profile,error);
    if(error){failed(3);return;}
    HRESULT hr=CreateCoreWebView2EnvironmentWithOptions(nullptr,profile.c_str(),nullptr,
        Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
        [](HRESULT result,ICoreWebView2Environment* env)->HRESULT{
            if(!IsWindow(mainWindow))return S_OK;
            if(FAILED(result)||!env){failed(2);return S_OK;}
            auto hr=env->CreateCoreWebView2Controller(mainWindow,
                Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(
                [](HRESULT code,ICoreWebView2Controller* ctrl)->HRESULT{
                    if(!IsWindow(mainWindow))return S_OK;
                    if(FAILED(code)||!ctrl){failed(2);return S_OK;}
                    controller=ctrl;
                    if(FAILED(ctrl->get_CoreWebView2(&web))||!web){failed(2);return S_OK;}
                    connectView();return S_OK;
                }).Get());
            if(FAILED(hr))failed(2);
            return S_OK;
        }).Get());
    if(FAILED(hr))failed(2);
}
LRESULT CALLBACK windowProc(HWND h,UINT m,WPARAM w,LPARAM l){
    switch(m){
    case WM_ERASEBKGND:return 1;
    case WM_PAINT:{
        PAINTSTRUCT ps{};auto dc=BeginPaint(h,&ps);
        RECT r{};GetClientRect(h,&r);
        HBRUSH bg=CreateSolidBrush(RGB(239,248,255));FillRect(dc,&r,bg);DeleteObject(bg);
        DrawIconEx(dc,(r.right-84)/2,r.bottom/2-80,icon,84,84,0,nullptr,DI_NORMAL);
        SetBkMode(dc,TRANSPARENT);SetTextColor(dc,RGB(7,31,73));
        HFONT font=CreateFontW(-22,0,0,0,FW_SEMIBOLD,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,L"Segoe UI");
        auto old=SelectObject(dc,font);r.top=r.bottom/2+16;
        DrawTextW(dc,L"Abrindo VitaControl…",-1,&r,DT_CENTER|DT_SINGLELINE);
        SelectObject(dc,old);DeleteObject(font);EndPaint(h,&ps);return 0;}
    case WM_GETMINMAXINFO:reinterpret_cast<MINMAXINFO*>(l)->ptMinTrackSize={400,400};return 0;
    case WM_SIZE:fit();InvalidateRect(h,nullptr,FALSE);return 0;
    case WM_MOVE:if(controller)controller->NotifyParentWindowPositionChanged();return 0;
    case WM_DPICHANGED:{
        auto r=reinterpret_cast<RECT*>(l);SetWindowPos(h,nullptr,r->left,r->top,r->right-r->left,r->bottom-r->top,SWP_NOZORDER|SWP_NOACTIVATE);return 0;}
    case WM_SETFOCUS:if(controller&&loaded)controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);return 0;
    case RetryMessage:
        if(test){quit(4);return 0;}
        if(MessageBoxW(h,L"Não foi possível carregar o VitaControl. Verifique a internet e tente novamente.",L"VitaControl",MB_RETRYCANCEL|MB_ICONINFORMATION)==IDRETRY&&web)
            web->Navigate(Home);
        else quit(4);
        return 0;
    case WM_CLOSE:
        if(checkingClose)return 0;
        if(loaded&&web){
            checkingClose=true;
            SetTimer(h,2,4000,nullptr);
            HRESULT hr=web->ExecuteScript(L"typeof unlocked37!=='undefined' && unlocked37 && (syncDirty || syncBusy || conflict39)",
                Callback<ICoreWebView2ExecuteScriptCompletedHandler>([](HRESULT code,LPCWSTR value)->HRESULT{
                    if(!checkingClose || !IsWindow(mainWindow))return S_OK;
                    KillTimer(mainWindow,2);checkingClose=false;
                    if((SUCCEEDED(code)&&value&&wcscmp(value,L"false")==0) ||
                       MessageBoxW(mainWindow,L"A sincronização pode estar pendente. Fechar mesmo assim?",L"VitaControl",MB_YESNO|MB_DEFBUTTON2|MB_ICONWARNING)==IDYES)quit(0);
                    return S_OK;
                }).Get());
            if(SUCCEEDED(hr))return 0;
            KillTimer(h,2);checkingClose=false;
        }
        quit(0);return 0;
    case WM_TIMER:
        if(w==1&&test)quit(5);
        if(w==2&&checkingClose){
            KillTimer(h,2);checkingClose=false;
            if(MessageBoxW(h,L"O VitaControl demorou a responder. Fechar mesmo assim?",L"VitaControl",MB_YESNO|MB_DEFBUTTON2)==IDYES)quit(0);
        }
        return 0;
    case ExitMessage:SetWindowLongPtrW(h,GWLP_USERDATA,static_cast<LONG_PTR>(w));DestroyWindow(h);return 0;
    case WM_DESTROY:
        mainWindow=nullptr;
        if(controller)controller->Close();
        web.Reset();controller.Reset();PostQuitMessage(static_cast<int>(GetWindowLongPtrW(h,GWLP_USERDATA)));return 0;
    }
    return DefWindowProcW(h,m,w,l);
}
}
int WINAPI wWinMain(HINSTANCE instance,HINSTANCE,PWSTR,int show){
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    HANDLE guard=CreateMutexW(nullptr,FALSE,L"Local\\VitaControlDesktop_01");
    if(guard&&GetLastError()==ERROR_ALREADY_EXISTS){
        if(HWND prior=FindWindowW(ClassName,nullptr)){
            if(IsIconic(prior))ShowWindow(prior,SW_RESTORE);
            SetForegroundWindow(prior);
        }
        CloseHandle(guard);return test?8:0;
    }
    if(FAILED(CoInitializeEx(nullptr,COINIT_APARTMENTTHREADED)))return 7;
    SetCurrentProcessExplicitAppUserModelID(L"VitaControl.Desktop");
    icon=(HICON)LoadImageW(instance,MAKEINTRESOURCEW(101),IMAGE_ICON,128,128,0);
    WNDCLASSEXW cls{};cls.cbSize=sizeof(cls);cls.hInstance=instance;cls.lpszClassName=ClassName;
    cls.lpfnWndProc=windowProc;cls.hCursor=LoadCursor(nullptr,IDC_ARROW);cls.hIcon=icon;
    cls.hIconSm=(HICON)LoadImageW(instance,MAKEINTRESOURCEW(101),IMAGE_ICON,32,32,0);
    if(!RegisterClassExW(&cls))return 7;
    RECT r{};SystemParametersInfoW(SPI_GETWORKAREA,0,&r,0);
    int width=(r.right-r.left)*9/10,height=(r.bottom-r.top)*9/10;
    mainWindow=CreateWindowExW(0,ClassName,L"VitaControl",WS_OVERLAPPEDWINDOW|WS_CLIPCHILDREN,
        (r.left+r.right-width)/2,(r.top+r.bottom-height)/2,width,height,nullptr,nullptr,instance,nullptr);
    if(!mainWindow)return 7;
    ShowWindow(mainWindow,show);UpdateWindow(mainWindow);
    if(test)SetTimer(mainWindow,1,50000,nullptr);
    start();
    MSG msg{};
    while(GetMessageW(&msg,nullptr,0,0)>0){TranslateMessage(&msg);DispatchMessageW(&msg);}
    CoUninitialize();if(guard)CloseHandle(guard);
    return int(msg.wParam);
}
