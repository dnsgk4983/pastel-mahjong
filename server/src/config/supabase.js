require("dotenv").config();

const { createClient } = require("@supabase/supabase-js");

const supabase_url = process.env.SUPABASE_URL;
const supabase_secret_key = process.env.SUPABASE_SECRET_KEY;

if (!supabase_url || !supabase_secret_key) {
    throw new Error("Supabase 환경변수가 설정되지 않았습니다.");
}

const supabase = createClient(
    supabase_url,
    supabase_secret_key,
    {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false
        }
    }
);

module.exports = supabase;