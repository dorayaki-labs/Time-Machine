// The gift's recordings (public/gift, credits in LICENSES.txt there). Loaded as
// soon as the gift shows, so a click is heard at once; browsers only let the
// sound out after that first click.
const NAMES = ['shake-1', 'shake-2', 'shake-3', 'chime'];

export function createSpeaker() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return null;
  const ctx = new Context();
  const sounds = Object.fromEntries(NAMES.map((name) => [name, fetch(`${import.meta.env.BASE_URL}gift/${name}.mp3`)
    .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(name))))
    .then((data) => ctx.decodeAudioData(data))
    .catch(() => null)])); // a missing sound is only silent
  return {
    async play(name) {
      ctx.resume?.();
      const buffer = await sounds[name];
      if (!buffer || ctx.state === 'closed') return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
    },
    close: () => { ctx.close?.().catch(() => {}); },
  };
}
