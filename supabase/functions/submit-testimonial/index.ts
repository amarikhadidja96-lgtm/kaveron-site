import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const DEFAULT_SALT = "kaveron_secure_testimonial_salt_2026";

async function hashIp(ip: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${ip}:${salt}`);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token.trim());
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const siteUrl = Deno.env.get("SITE_URL") || "";

  let allowedOrigin = siteUrl;
  if (
    !siteUrl ||
    origin === siteUrl ||
    origin.startsWith("http://localhost:") ||
    origin.startsWith("http://127.0.0.1:") ||
    origin.startsWith("https://localhost:")
  ) {
    allowedOrigin = origin || "*";
  }

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Max-Age": "86400",
  };
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();

    // 1. Honeypot check: reject bots silently
    if (body.honeypot && String(body.honeypot).trim() !== "") {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Validate input fields server-side
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const roleCompany = typeof body.role_company === "string" ? body.role_company.trim() : null;
    const quote = typeof body.quote === "string" ? body.quote.trim() : "";
    const rating = typeof body.rating === "number" ? body.rating : parseInt(body.rating, 10);
    const consentPublish = body.consent_publish === true;
    const rawLang = typeof body.language === "string" ? body.language.trim() : "en";
    const language = ["en", "ar", "fr"].includes(rawLang) ? rawLang : "en";

    if (!token || token.length < 16) {
      return new Response(
        JSON.stringify({ ok: false, error: "This review link is invalid, expired, or has already been used." }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    if (!name || name.length > 120) {
      return new Response(JSON.stringify({ ok: false, error: "Name must be between 1 and 120 characters." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (roleCompany && roleCompany.length > 120) {
      return new Response(JSON.stringify({ ok: false, error: "Role or company must not exceed 120 characters." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!quote || quote.length < 20 || quote.length > 600) {
      return new Response(JSON.stringify({ ok: false, error: "Feedback must be between 20 and 600 characters." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return new Response(JSON.stringify({ ok: false, error: "Rating must be an integer between 1 and 5." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!consentPublish) {
      return new Response(JSON.stringify({ ok: false, error: "Publication consent is required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 3. Extract and hash client IP for rate limiting
    const clientIp =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-real-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "0.0.0.0";

    const salt = Deno.env.get("IP_HASH_SALT") || DEFAULT_SALT;
    const ipHash = await hashIp(clientIp, salt);

    // 4. Initialize Supabase Admin Client using service role key
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in edge function environment.");
      return new Response(JSON.stringify({ ok: false, error: "Server configuration error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false },
    });

    // 5. Salted hashed-IP rate limit: Max 5 submissions per hour per hashed IP
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error: countError } = await supabase
      .from("testimonials")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", oneHourAgo);

    if (countError) {
      console.error("Rate limit check error:", countError);
    } else if (count !== null && count >= 5) {
      return new Response(
        JSON.stringify({ ok: false, error: "Rate limit exceeded. Please try again later." }),
        {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // 6. Look up and validate review invite token
    const tokenHash = await hashToken(token);
    const { data: invite, error: inviteErr } = await supabase
      .from("review_invites")
      .select("id, expires_at, used_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (inviteErr) {
      console.error("Invite lookup error:", inviteErr);
      return new Response(
        JSON.stringify({ ok: false, error: "This review link is invalid, expired, or has already been used." }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const now = new Date();
    if (!invite || invite.used_at !== null || new Date(invite.expires_at) < now) {
      return new Response(
        JSON.stringify({ ok: false, error: "This review link is invalid, expired, or has already been used." }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // 7. Insert testimonial as 'pending'
    const { error: insertErr } = await supabase.from("testimonials").insert({
      name,
      role_company: roleCompany,
      quote,
      rating,
      language,
      status: "pending",
      consent_publish: true,
      invite_id: invite.id,
      ip_hash: ipHash,
      sort_order: 0,
    });

    if (insertErr) {
      console.error("Testimonial insertion error:", insertErr);
      return new Response(JSON.stringify({ ok: false, error: "Failed to submit testimonial. Please try again." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 8. Mark the invite as used
    const { error: updateErr } = await supabase
      .from("review_invites")
      .update({ used_at: now.toISOString() })
      .eq("id", invite.id);

    if (updateErr) {
      console.error("Failed to mark invite as used:", updateErr);
      // Testimonial was already created, don't fail client response
    }

    // Return only { ok: true }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Unexpected error in submit-testimonial:", err);
    return new Response(JSON.stringify({ ok: false, error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
