// Guarda no próprio aparelho (IndexedDB) o áudio de cada cifra gerada, para o "tocar junto"
// funcionar também com cifras do histórico. Mantém só os mais recentes para não ocupar espaço.

const BANCO = 'achar-cifra';
const LOJA = 'audios';
const MAX = 8;

function abrir() {
  return new Promise((ok, falha) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => falha(r.error);
  });
}

const pedido = (r) => new Promise((ok, falha) => { r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });

export async function guardarAudio(id, blob) {
  try {
    const db = await abrir();
    const loja = db.transaction(LOJA, 'readwrite').objectStore(LOJA);
    await pedido(loja.put({ blob, data: Date.now() }, id));
    // Apaga os mais antigos além do limite
    const chaves = await pedido(loja.getAllKeys());
    if (chaves.length > MAX) {
      const itens = await pedido(loja.getAll());
      const ordem = chaves.map((k, i) => ({ k, data: itens[i].data })).sort((a, b) => a.data - b.data);
      for (const { k } of ordem.slice(0, chaves.length - MAX)) loja.delete(k);
    }
    return true;
  } catch {
    return false; // sem espaço ou navegador sem IndexedDB: o "tocar junto" pede o arquivo de novo
  }
}

export async function lerAudio(id) {
  try {
    const db = await abrir();
    const item = await pedido(db.transaction(LOJA).objectStore(LOJA).get(id));
    return item ? item.blob : null;
  } catch {
    return null;
  }
}

export async function apagarAudio(id) {
  try { const db = await abrir(); await pedido(db.transaction(LOJA, 'readwrite').objectStore(LOJA).delete(id)); } catch {}
}

export async function apagarTodosAudios() {
  try { const db = await abrir(); await pedido(db.transaction(LOJA, 'readwrite').objectStore(LOJA).clear()); } catch {}
}
