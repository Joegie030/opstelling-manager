/** Open WhatsApp met een kant-en-klaar bericht. De gebruiker kiest zelf de chat. */
export function deelViaWhatsApp(tekst: string): void {
  const bericht = encodeURIComponent(tekst);
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1) {
    // Op de telefoon direct de app openen. De omweg via wa.me toont eerst een
    // tussenpagina en verminkt daarbij de emoji's tot vraagtekens.
    window.location.href = `whatsapp://send?text=${bericht}`;
  } else {
    window.open(`https://web.whatsapp.com/send?text=${bericht}`, '_blank', 'noopener');
  }
}
