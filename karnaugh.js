// A Karnaugh map to fill in, and the simplest sum of products for it.
// Made from tools/site/karnaugh.js: change it there.
const Karnaugh = (() => {
  const gray = { 1: [0, 1], 2: [0, 1, 3, 2] };
  const bits = n => { let count = 0; for (; n; n &= n - 1) count++; return count; };

  /** The fewest and largest groups covering `ones`; `free` may be used but needn't be. */
  function simplest(ones, free, variables) {
    if (!ones.length) return [];
    const full = (1 << variables) - 1;
    let level = new Map([...ones, ...free].map(m => [`${m},0`, { value: m, mask: 0 }])), primes = [];
    while (level.size) {
      const next = new Map(), used = new Set(), all = [...level.entries()];
      for (const [key, a] of all) for (const [other, b] of all) {
        const differs = a.value ^ b.value;
        if (a.mask !== b.mask || bits(differs) !== 1) continue;
        used.add(key).add(other);
        const mask = a.mask | differs, value = a.value & ~mask & full;
        next.set(`${value},${mask}`, { value, mask });
      }
      for (const [key, a] of all) if (!used.has(key)) primes.push(a);
      level = next;
    }
    const covers = (p, m) => (m & ~p.mask & full) === p.value;
    primes = primes.filter(p => ones.some(m => covers(p, m)));
    // Petrick's method: with 16 squares there are few enough to try them all,
    // the smallest number of groups first, then the fewest letters.
    const letters = p => variables - bits(p.mask);
    let best = null, cost = Infinity;
    (function choose(chosen, sum) {
      if (chosen.length * 100 + sum >= cost) return;
      const left = ones.filter(m => !chosen.some(p => covers(p, m)));
      if (!left.length) { best = chosen; cost = chosen.length * 100 + sum; return; }
      // The one with the fewest ways to cover it.
      const ways = left.map(m => primes.filter(p => covers(p, m))).sort((a, b) => a.length - b.length)[0];
      for (const p of ways) choose([...chosen, p], sum + letters(p));
    })([], 0);
    return best.map(p => ({ ...p, cells: [...Array(full + 1).keys()].filter(m => covers(p, m)) })).sort((a, b) => b.cells.length - a.cells.length || a.value - b.value);
  }

  /** A group as its letters: [["A", false], ["B", true]] is A and not B. */
  const term = (p, names) => names.map((name, i) => [name, 1 << (names.length - 1 - i)])
    .filter(([, bit]) => !(p.mask & bit)).map(([name, bit]) => [name, !(p.value & bit)]);

  return { simplest, term, gray };
})();

if (typeof document !== "undefined") for (const root of document.querySelectorAll(".map")) {
  const words = JSON.parse(root.dataset.words), grid = root.querySelector(".grid"), result = root.querySelector(".result"), list = root.querySelector(".groups");
  const colors = ["#c2187a", "#c26a00", "#1f5fc4", "#0c7a55", "#6b3fb5", "#8a6d00", "#a33", "#357"];
  // Each size keeps its own map. They start as the examples on the page.
  const maps = { 3: [1, 0, 1, 0, 1, 0, 1, 1], 4: [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2] };
  let variables = 3, values = maps[3];

  const html = (p, names) => { const t = Karnaugh.term(p, names); return t.length ? t.map(([n, not]) => not ? `<span class="over"><span class="said">${words.not} </span>${n}</span>` : n).join("") : "1"; };
  const spoken = (p, names) => { const t = Karnaugh.term(p, names); return t.length ? t.map(([n, not]) => not ? `${words.not} ${n}` : n).join(` ${words.and} `) : "1"; };

  function draw(focus) {
    const names = ["A", "B", "C", "D"].slice(0, variables), down = variables === 4 ? 2 : 1, across = 2;
    const groups = Karnaugh.simplest(values.flatMap((v, m) => v === 1 ? [m] : []), values.flatMap((v, m) => v === 2 ? [m] : []), variables);
    const rows = Karnaugh.gray[down].map(r => {
      const cells = Karnaugh.gray[across].map(c => {
        const m = r << across | c, text = ["0", "1", "X"][values[m]];
        const rings = groups.map((g, i) => g.cells.includes(m) ? i : -1).filter(i => i >= 0);
        const shadow = rings.map((i, n) => `inset 0 0 0 ${3 * (n + 1)}px ${colors[i % colors.length]}`).join(",");
        return `<td><button type="button" data-m="${m}" data-value="${text}" style="box-shadow:${shadow || "none"}" aria-label="${names.map((n, i) => `${n} ${m >> (variables - 1 - i) & 1}`).join(", ")}: ${text}">${text}<small>${m}</small></button></td>`;
      }).join("");
      return `<tr><th scope="row">${r.toString(2).padStart(down, "0")}</th>${cells}</tr>`;
    }).join("");
    grid.innerHTML = `<table><thead><tr><th>${names.slice(0, down).join("")} \\ ${names.slice(down).join("")}</th>${Karnaugh.gray[across].map(c => `<th scope="col">${c.toString(2).padStart(across, "0")}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>`;
    result.innerHTML = "Y = " + (groups.length ? groups.map(g => html(g, names)).join(" + ") : "0");
    result.setAttribute("aria-label", "Y = " + (groups.length ? groups.map(g => spoken(g, names)).join(` ${words.or} `) : "0"));
    list.innerHTML = groups.map((g, i) => `<li><span style="color:${colors[i % colors.length]}" aria-hidden="true">■</span> ${html(g, names)}: ${words.cells} ${g.cells.join(", ")}</li>`).join("");
    if (focus !== undefined) grid.querySelector(`[data-m="${focus}"]`)?.focus();
  }
  grid.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const m = Number(button.dataset.m);
    values[m] = (values[m] + 1) % 3;
    draw(m);
  });
  root.addEventListener("change", event => {
    if (event.target.name !== "variables") return;
    variables = Number(event.target.value);
    values = maps[variables];
    draw();
  });
  root.querySelector(".reset").addEventListener("click", () => { values.fill(0); draw(); });
  root.hidden = false;
  draw();
}
if (typeof module !== "undefined") module.exports = Karnaugh;
