'use strict';
/* TestCrafter — otomatik kayıt: son oturum bu tarayıcının IndexedDB deposunda tutulur */

const Auto = {
  clean: true,          // son değişiklikler depoya yazıldı mı
  timer: 0,
  running: null,
  onState: () => {},
};

let autoDb;
function openAutoDb() {
  return autoDb ??= new Promise((res, rej) => {
    const rq = indexedDB.open('testcrafter', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
async function autoTx(mode, fn) {
  const db = await openAutoDb();
  return new Promise((res, rej) => {
    const tx = db.transaction('kv', mode);
    let out;
    fn(tx.objectStore('kv'), v => { out = v; });
    tx.oncomplete = () => res(out);
    tx.onerror = tx.onabort = () => rej(tx.error);
  });
}

function autosaveSoon() {
  if (!S.questions.length) { clearTimeout(Auto.timer); Auto.clean = true; Auto.onState('idle'); return; }
  Auto.clean = false;
  clearTimeout(Auto.timer);
  Auto.timer = setTimeout(autosaveNow, 700);
}

async function autosaveNow() {
  if (Auto.running) { await Auto.running; if (Auto.clean) return; }
  if (!S.questions.length) return;
  Auto.clean = true;    // yazma sürerken gelen değişiklik bunu yeniden false yapar
  const docs = S.docs.slice();
  const session = { ts: Date.now(), docs: docs.map(d => ({ id: d.id, name: d.name })), ...projectState() };
  Auto.running = autoTx('readwrite', st => {
    st.put(session, 'session');
    // Belge baytları yalnızca bir kez yazılır; artık kullanılmayanlar silinir
    const rq = st.getAllKeys();
    rq.onsuccess = () => {
      const keys = new Set(rq.result);
      for (const d of docs) if (!keys.delete('doc:' + d.id)) st.put(d.bytes, 'doc:' + d.id);
      for (const k of keys) if (String(k).startsWith('doc:')) st.delete(k);
    };
  });
  try { await Auto.running; Auto.onState('saved'); }
  catch (e) { console.error(e); Auto.clean = false; Auto.onState('failed'); }
  finally { Auto.running = null; }
}

const autosavePeek = () => autoTx('readonly', (st, set) => { const r = st.get('session'); r.onsuccess = () => set(r.result || null); });

async function autosaveRestore() {
  const o = await autosavePeek();
  if (!o) return;
  const bytes = {};
  await autoTx('readonly', st => o.docs.forEach(d => { const r = st.get('doc:' + d.id); r.onsuccess = () => { bytes[d.id] = r.result; }; }));
  if (o.docs.some(d => !bytes[d.id])) throw new Error(tr('Kayıtlı oturumun belgeleri eksik.'));
  await applyProject(o, o.docs.map(d => ({ ...d, bytes: bytes[d.id] })));
}

async function autosaveClear() {
  clearTimeout(Auto.timer);
  if (Auto.running) await Auto.running.catch(() => {});
  Auto.clean = true;
  await autoTx('readwrite', st => st.clear());
}
