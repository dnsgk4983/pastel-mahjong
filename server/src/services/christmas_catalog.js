const supabase = require("../config/supabase");
const { rpc_error } = require("./skins");

const season = "christmas_2026";
const roster = "yuni huya hina mashiro lize tabi shibuki rin nana riko toa rang hiyori mary".split(" ");

async function get_christmas_catalog() {
    const { data: catalog, error: catalog_error } = await supabase
        .from("christmas_illustrations")
        .select("member,profile_skin_id,profile_image_path,lobby_image_path")
        .eq("season", season);

    if (catalog_error) {
        throw rpc_error(catalog_error);
    }

    const records = new Map(catalog.map((item) => [item.member, item]));
    const known = roster.map((member) => records.get(member)).filter((item) => {
        return item
            && item.profile_skin_id === `christmas_profile_${item.member}`
            && item.profile_image_path === `skin/winter/profile_${item.member}_winter.png`
            && item.lobby_image_path === `skin/winter/lobby_character_${item.member}_winter.png`;
    });
    let items = [];

    if (known.length) {
        const { data: skins, error: skins_error } = await supabase
            .from("skins")
            .select("id,name,rarity,image_path")
            .eq("category", "profile")
            .eq("is_active", true)
            .in("id", known.map((item) => item.profile_skin_id));

        if (skins_error) {
            throw rpc_error(skins_error);
        }

        const by_id = new Map(skins.map((skin) => [skin.id, skin]));
        items = known.flatMap((art) => {
            const skin = by_id.get(art.profile_skin_id);
            if (!skin || skin.image_path !== art.profile_image_path) {
                return [];
            }

            return [{
                id: skin.id,
                skin_id: skin.id,
                member: art.member,
                name: skin.name,
                rarity: skin.rarity,
                category: "profile",
                season,
                image_path: art.profile_image_path,
                lobby_image_path: art.lobby_image_path
            }];
        });
    }

    return {
        success: true,
        season,
        available: false,
        claimed: false,
        registered_profiles: items.length,
        items
    };
}

module.exports = { get_christmas_catalog };
