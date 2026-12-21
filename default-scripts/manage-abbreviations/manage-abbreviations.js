document.addEventListener("DOMContentLoaded", function () {
  const body = document.body;
  if (!body) return;

  const SKIP_ANCESTOR_SELECTOR = [
    "SCRIPT",
    "STYLE",
    "ABBR",
    "TEXTAREA",
    "CODE",
    "PRE",
    "KBD",
    "SAMP",
    "A",
    "BUTTON",
    "INPUT",
    "SELECT",
    "OPTION",
  ].join(",");

  const replacementRules = [
    {
      terms: ["DPN", "NDP", "NPD"],
      title: "Diabetic peripheral neuropathy",
      caseSensitive: true,
    },
    {
      terms: ["CKD"],
      title: "Chronic kidney disease",
      caseSensitive: true,
    },
  ];

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  const compiledRules = replacementRules.map((rule) => {
    const pattern = rule.terms.map(escapeRegex).join("|");
    const flags = rule.caseSensitive ? "g" : "gi";
    return {
      title: rule.title,
      regex: new RegExp(`\\b(${pattern})(?=$|[.,;:!?\\)\\]\\}'"\\s])`, flags),
    };
  });

  function collectMatches(text) {
    const matches = [];

    for (const rule of compiledRules) {
      rule.regex.lastIndex = 0;
      let match;
      while ((match = rule.regex.exec(text)) !== null) {
        matches.push({
          start: match.index,
          end: match.index + match[0].length,
          text: match[0],
          title: rule.title,
        });
      }
    }

    if (matches.length === 0) return [];

    matches.sort((a, b) => a.start - b.start || b.end - a.end);

    const nonOverlapping = [];
    let lastEnd = 0;
    for (const m of matches) {
      if (m.start >= lastEnd) {
        nonOverlapping.push(m);
        lastEnd = m.end;
      }
    }
    return nonOverlapping;
  }

  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parentEl = node.parentElement;
      if (!parentEl || !node.nodeValue || !node.nodeValue.trim()) {
        return NodeFilter.FILTER_REJECT;
      }
      if (parentEl.closest(SKIP_ANCESTOR_SELECTOR)) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const textNodes = [];
  let current;
  while ((current = walker.nextNode())) {
    textNodes.push(current);
  }

  for (const node of textNodes) {
    const content = node.nodeValue;
    const matches = collectMatches(content);
    if (matches.length === 0) continue;

    const fragment = document.createDocumentFragment();
    let cursor = 0;

    for (const m of matches) {
      if (m.start > cursor) {
        fragment.appendChild(document.createTextNode(content.slice(cursor, m.start)));
      }
      const abbr = document.createElement("abbr");
      abbr.title = m.title;
      abbr.textContent = m.text;
      fragment.appendChild(abbr);
      cursor = m.end;
    }

    if (cursor < content.length) {
      fragment.appendChild(document.createTextNode(content.slice(cursor)));
    }

    node.parentNode.replaceChild(fragment, node);
  }
});
