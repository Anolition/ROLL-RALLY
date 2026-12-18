// Sites / Cloudflare Worker entry for the Roll & Rally room API. Needs a D1 binding named DB.
import { handleApi, D1Store } from "./api.js";

export default {
  async fetch(request, env) {
    if (!env.DB) return new Response(JSON.stringify({ error: "The D1 binding DB is not configured for this Worker." }), { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
    try {
      return await handleApi(request, new D1Store(env.DB));
    } catch (error) {
      console.error(error); // details stay in the server log
      return new Response(JSON.stringify({ error: "Room service error" }), { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
    }
  },
};
