export function getFlatSideBarLinks(sidebar) {
  let links = [];

  for (const entry of sidebar) {
    if (entry.items) {
      links.push(...entry.items);
    } else {
      links.push(entry);
    }
  }

  return links;
}
