// The guide. Made from tools/guide/guide.js: change it there.
// The search looks in search-index.js, so it works without a server.
(() => {
  document.documentElement.classList.add("js");

  // The navigation as a menu on a phone.
  const menu = document.querySelector(".menu");
  const navigation = document.getElementById("navigation");
  const showMenu = (isOpen) => {
    navigation.classList.toggle("open", isOpen);
    menu.setAttribute("aria-expanded", String(isOpen));
    // It opens at the top of the page.
    if (isOpen) scrollTo({ top: 0, behavior: "instant" });
  };
  menu.addEventListener("click", () => showMenu(!navigation.classList.contains("open")));

  // The page you're on is in sight in a long navigation.
  const current = navigation.querySelector("[aria-current]");
  if (current && current.offsetTop > navigation.clientHeight - 80) navigation.scrollTop = current.offsetTop - navigation.clientHeight / 2;

  // The part being read is marked under "On this page".
  const rows = new Map([...document.querySelectorAll(".toc a")].map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
  const headings = [...document.querySelectorAll("main h2[id], main h3[id]")];
  if (rows.size) {
    const mark = () => {
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      const read = atEnd ? headings.at(-1) : headings.filter((h) => h.getBoundingClientRect().top < 120).at(-1);
      rows.forEach((row, id) => row.classList.toggle("here", id === read?.id));
    };
    addEventListener("scroll", mark, { passive: true });
    mark();
  }

  // The search.
  const form = document.querySelector(".search");
  const input = form.querySelector("input");
  const results = form.querySelector(".results");
  const status = form.querySelector(".status");
  const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const pattern = (words) => new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  const marked = (text, words) => text.split(pattern(words)).map((part, i) => (i % 2 ? `<mark>${escape(part)}</mark>` : escape(part))).join("");

  function find(words) {
    const hits = [];
    for (const [page, title, anchor, heading, text] of window.guideIndex ?? []) {
      const [t, h, b] = [title, heading, text].map((s) => s.toLowerCase());
      if (!words.every((w) => t.includes(w) || h.includes(w) || b.includes(w))) continue;
      let score = anchor ? 0 : 1;
      for (const w of words) score += (t.includes(w) ? (anchor ? 4 : 12) : 0) + (h.includes(w) ? 9 : 0) + (b.includes(w) ? 1 : 0);
      hits.push({ page, title, anchor, heading, text, score });
    }
    return hits.sort((a, b) => b.score - a.score).slice(0, 12);
  }

  function snippet(text, words) {
    // From a little before the first of the words, or the beginning if none is there.
    const found = words.map((w) => text.toLowerCase().indexOf(w)).filter((i) => i >= 0);
    const at = found.length ? Math.min(...found) - 50 : 0;
    const from = at > 0 ? text.indexOf(" ", at) + 1 : 0;
    return (from ? "… " : "") + marked(text.slice(from, from + 150), words) + (text.length > from + 150 ? " …" : "");
  }

  function search() {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    results.hidden = !words.length;
    if (!words.length) { status.textContent = ""; return; }
    const hits = find(words);
    results.innerHTML = hits.map((hit) =>
      `<a href="${hit.page}.html${hit.anchor ? `#${hit.anchor}` : ""}"><b>${marked(hit.title, words)}</b>${hit.heading ? ` › ${marked(hit.heading, words)}` : ""}<span>${snippet(hit.text, words)}</span></a>`,
    ).join("") || `<p>${input.dataset.none} “${escape(input.value.trim())}”.</p>`;
    status.textContent = hits.length ? `${hits.length} ${input.dataset.hits}` : `${input.dataset.none} ${input.value}`;
  }

  const close = () => { results.hidden = true; };
  input.addEventListener("input", search);
  input.addEventListener("focus", search);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    results.querySelector("a")?.click();
  });
  form.addEventListener("keydown", (event) => {
    const links = [...results.querySelectorAll("a")];
    const at = links.indexOf(document.activeElement);
    if (event.key === "Escape") { close(); input.focus(); close(); }
    if (!links.length || results.hidden || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "ArrowDown" ? at + 1 : at - 1;
    (next < 0 ? input : links[Math.min(next, links.length - 1)]).focus();
  });
  results.addEventListener("click", (event) => { if (event.target.closest("a")) close(); });
  document.addEventListener("click", (event) => { if (!form.contains(event.target)) close(); });
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && !event.metaKey && !event.ctrlKey && document.activeElement !== input) {
      event.preventDefault();
      input.focus();
    }
  });
})();
