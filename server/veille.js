/*
 * Veille des connexions : l'adversaire doit savoir vite que quelqu'un a disparu.
 * Un relais (celui de l'hébergeur, d'un opérateur, d'une entreprise) peut garder sa
 * connexion avec nous ouverte et répondre aux « ping » du protocole à la place du
 * joueur. Seul un message écrit par la page prouve que le joueur est là.
 */
function watch(wss, lost, options) {
  const o = Object.assign({ beat: 2000, ask: 7000, silence: 15000 }, options);
  const timer = setInterval(() => {
    const now = Date.now();
    wss.clients.forEach((ws) => {
      if (ws.readyState !== 1) return lost(ws);                 /* départ annoncé : on n'attend pas que le relais raccroche */
      const quiet = now - ws.heard;
      if (quiet > o.silence) return ws.terminate();
      if (quiet > o.ask) { try { ws.send('{"type":"alive"}'); } catch (e) { /* elle se ferme : vue au tour suivant */ } }
    });
  }, o.beat);
  return { stop() { clearInterval(timer); } };
}

module.exports = { watch };
