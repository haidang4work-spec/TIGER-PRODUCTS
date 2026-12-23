// Supabase giả cho test: trả JSON theo đoạn URL.
function fakeFetch(map) {
  const calls = [];
  const fn = async (url, opts = {}) => {
    calls.push({ url, opts });
    for (const [part, reply] of Object.entries(map)) {
      if (!url.includes(part)) continue;
      const r = typeof reply === "function" ? reply(url, opts) : reply;
      if (r instanceof Error) throw r;
      const status = r && r.status ? r.status : 200;
      const body = r && "body" in r ? r.body : r;
      return new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    }
    return new Response("[]", { status: 200 });
  };
  fn.calls = calls;
  return fn;
}
module.exports = { fakeFetch };
