(() => {
  // Transfer only an explicit export. Android asks for a destination for every file.
  document.documentElement.setAttribute('data-vc-installed', '');
  function connect(event) {
    if (event.data !== 'vitacontrol.documents.v1' || event.ports.length !== 1) return;
    window.removeEventListener('message', connect);
    const port = event.ports[0], queue = [];
    let offset = 0, running = false;
    function next() {
      if (running || !queue.length) return;
      running = true;
      offset = 0;
      const item = queue[0];
      port.postMessage(JSON.stringify({ name:item.name, size:item.blob.size }));
    }
    port.onmessage = async ({data}) => {
      const item=queue[0];
      if (!item) return;
      if (data === 'read') {
        try {
          const bytes = new Uint8Array(await item.blob.slice(offset,offset+49152).arrayBuffer());
          let part = '';
          for (let n=0; n<bytes.length; n+=8192) part+=String.fromCharCode(...bytes.subarray(n,n+8192));
          offset+=bytes.length;
          port.postMessage(btoa(part));
        } catch { port.postMessage('!'); }
      } else {
        queue.shift(); running=false; next();
      }
    };
    window.download = (name, body, type) => {
      queue.push({name, blob:new Blob([body],{type})});
      next();
    };
  }
  window.addEventListener('message', connect);
})();
