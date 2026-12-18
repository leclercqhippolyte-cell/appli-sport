// Silhouette musculaire (face et dos) : chaque muscle porte data-z = id de zone.
// body(on, sec, side, cls, label) renvoie un SVG où les zones `on` sont surlignées
// et les zones `sec` (muscles secondaires) teintées.

const SIDE = {
  "pec-haut": "f", "pec-mil": "f", "pec-bas": "f", "delt-ant": "f", "delt-lat": "f",
  "biceps": "f", "avbras": "f", "abdo-haut": "f", "abdo-bas": "f", "oblic": "f", "quads": "f",
  "dos-larg": "b", "dos-ep": "b", "lomb": "b", "traps": "b", "delt-post": "b",
  "tri-lat": "b", "tri-long": "b", "fess": "b", "fess-moy": "b", "ischios": "b", "mollets": "b", "adduct": "f"
};

const BASE = `
<circle class="b" cx="60" cy="16" r="11"/>
<rect class="b" x="54" y="25" width="12" height="11" rx="4"/>
<path class="b" d="M42 36 H78 Q88 38 86 52 L79 104 H41 L34 52 Q32 38 42 36 Z"/>
<path class="b" d="M41 103 H79 L75 121 Q60 130 45 121 Z"/>
<circle class="b" cx="23" cy="118" r="4.5"/><circle class="b" cx="97" cy="118" r="4.5"/>
<circle class="b" cx="50" cy="174" r="5.5"/><circle class="b" cx="70" cy="174" r="5.5"/>
<ellipse class="b" cx="50" cy="199" rx="6" ry="19"/><ellipse class="b" cx="70" cy="199" rx="6" ry="19"/>
<ellipse class="b" cx="48" cy="224" rx="7.5" ry="4"/><ellipse class="b" cx="72" cy="224" rx="7.5" ry="4"/>`;

const FRONT = BASE + `
<path data-z="delt-lat" d="M36 37 A9 10 0 0 0 36 57 Z"/>
<path data-z="delt-ant" d="M36 37 A9 10 0 0 1 36 57 Z"/>
<path data-z="delt-lat" d="M84 37 A9 10 0 0 1 84 57 Z"/>
<path data-z="delt-ant" d="M84 37 A9 10 0 0 0 84 57 Z"/>
<path data-z="pec-haut" d="M46 39 H59 V47 H43 V42 Q43 39 46 39 Z"/>
<rect data-z="pec-mil" x="43" y="47" width="16" height="8"/>
<path data-z="pec-bas" d="M43 55 H59 V62 Q51 67 43 60 Z"/>
<path data-z="pec-haut" d="M74 39 H61 V47 H77 V42 Q77 39 74 39 Z"/>
<rect data-z="pec-mil" x="61" y="47" width="16" height="8"/>
<path data-z="pec-bas" d="M77 55 H61 V62 Q69 67 77 60 Z"/>
<rect data-z="abdo-haut" x="49" y="67" width="22" height="17" rx="4"/>
<rect data-z="abdo-bas" x="49" y="85" width="22" height="17" rx="4"/>
<rect data-z="oblic" x="41.5" y="66" width="6.5" height="33" rx="3"/>
<rect data-z="oblic" x="72" y="66" width="6.5" height="33" rx="3"/>
<ellipse data-z="biceps" cx="29" cy="72" rx="6" ry="12"/>
<ellipse data-z="biceps" cx="91" cy="72" rx="6" ry="12"/>
<ellipse data-z="avbras" cx="25" cy="99" rx="5" ry="13"/>
<ellipse data-z="avbras" cx="95" cy="99" rx="5" ry="13"/>
<ellipse data-z="quads" cx="50" cy="146" rx="9.5" ry="25"/>
<ellipse data-z="quads" cx="70" cy="146" rx="9.5" ry="25"/>
<path data-z="adduct" d="M59.5 124 Q56 136 57.5 152 Q54 140 54.5 128 Z"/>
<path data-z="adduct" d="M60.5 124 Q64 136 62.5 152 Q66 140 65.5 128 Z"/>`;

const BACK = BASE + `
<path data-z="traps" d="M53 27 H67 L80 39 L66 50 H54 L40 39 Z"/>
<ellipse data-z="delt-post" cx="36" cy="47" rx="9" ry="10"/>
<ellipse data-z="delt-post" cx="84" cy="47" rx="9" ry="10"/>
<path data-z="dos-larg" d="M44 48 L53 52 L53 86 Q48 90 45 84 L40 59 Z"/>
<path data-z="dos-larg" d="M76 48 L67 52 L67 86 Q72 90 75 84 L80 59 Z"/>
<rect data-z="dos-ep" x="54.5" y="51" width="11" height="26" rx="3"/>
<rect data-z="lomb" x="51" y="79" width="18" height="22" rx="5"/>
<path data-z="tri-lat" d="M29 60 A6 12 0 0 0 29 84 Z"/>
<path data-z="tri-long" d="M29 60 A6 12 0 0 1 29 84 Z"/>
<path data-z="tri-lat" d="M91 60 A6 12 0 0 1 91 84 Z"/>
<path data-z="tri-long" d="M91 60 A6 12 0 0 0 91 84 Z"/>
<ellipse data-z="avbras" cx="25" cy="99" rx="5" ry="13"/>
<ellipse data-z="avbras" cx="95" cy="99" rx="5" ry="13"/>
<ellipse data-z="fess-moy" cx="44.5" cy="104.5" rx="6" ry="5.5"/>
<ellipse data-z="fess-moy" cx="75.5" cy="104.5" rx="6" ry="5.5"/>
<ellipse data-z="fess" cx="51" cy="113" rx="9.5" ry="10"/>
<ellipse data-z="fess" cx="69" cy="113" rx="9.5" ry="10"/>
<ellipse data-z="ischios" cx="50" cy="147" rx="9" ry="23"/>
<ellipse data-z="ischios" cx="70" cy="147" rx="9" ry="23"/>
<ellipse data-z="mollets" cx="50" cy="195" rx="7.5" ry="17"/>
<ellipse data-z="mollets" cx="70" cy="195" rx="7.5" ry="17"/>`;

function body(on, sec, side, cls, label) {
  on = on || []; sec = sec || []; side = side || "fb";
  const paint = s => s.replace(/data-z="([a-z-]+)"/g, (m, z) =>
    m + (on.includes(z) ? ' class="on"' : sec.includes(z) ? ' class="sec"' : ""));
  const both = side === "fb";
  const f = side.includes("f") ? `<g>${paint(FRONT)}</g>` : "";
  const b = side.includes("b") ? `<g transform="translate(${both ? 130 : 0} 0)">${paint(BACK)}</g>` : "";
  const aria = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="sil ${cls || ""}" viewBox="0 0 ${both ? 250 : 120} 232" ${aria}>${f}${b}</svg>`;
}
