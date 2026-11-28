const supabase = require("./src/config/supabase");

async function test_connection() {
    try {
        const { data, error } = await supabase
            .from("skins")
            .select("id, category, name");

        if (error) {
            throw error;
        }

        console.log("Supabase 연결 성공!");
        console.log(`등록된 스킨: ${data.length}개`);
        console.table(data);
    } catch (error) {
        console.error("Supabase 연결 실패:", error.message);
        process.exitCode = 1;
    }
}

test_connection();