// Ask Wikimedia for a small copy instead of the full-size photo
export function thumb(url, width = 500) {
  if (!url?.includes("commons.wikimedia.org/wiki/Special:Redirect/file/")) {
    return url;
  }
  return `${url}${url.includes("?") ? "&" : "?"}width=${width}`;
}
