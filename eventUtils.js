// eventUtils.js
import { EmbedBuilder } from "discord.js";

// --------------------------
// 🔧 TIME HELPERS
// --------------------------

export function formatTime(t) {
    let [h, m] = t.split(":").map(Number);
    const suffix = h >= 12 ? "PM" : "AM";
    h = (h % 12) || 12;
    return `${h}:${m.toString().padStart(2, "0")} ${suffix}`;
}

export function makeDate(time) {
    const [h, m] = time.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
}

export function toUnix(startTime) {
    const now = new Date();
    const event = makeDate(startTime);

    if (event < now) event.setDate(event.getDate() + 1);
    return Math.floor(event.getTime() / 1000);
}

export const discordTime = unix => `<t:${unix}:t>`;
export const discordDate = unix => `<t:${unix}:F>`;
export const discordRelative = unix => `<t:${unix}:R>`;

// Active detection
export function isActive(start, end) {
    const now = new Date();
    const s = makeDate(start);
    const e = makeDate(end);

    if (end === "24:00") {
        e.setDate(e.getDate() + 1);
        e.setHours(0, 0, 0, 0);
    }

    return now >= s && now <= e;
}

// --------------------------
// 🎨 BUILD EVENT EMBED
// --------------------------

export function buildEventEmbed(eventName, eventsData) {
    const matches = eventsData.filter(e => e.name === eventName);
    if (!matches.length) return null;

    const eventIcon = matches[0].icon;
    const maps = matches.map(e => e.map).join(", ");
    let windows = [];

    // Build full event windows
    for (const ev of matches) {
        for (const t of ev.times) {
            const unix = toUnix(t.start);
            windows.push({
                map: ev.map,
                start: t.start,
                end: t.end,
                unix,
                active: isActive(t.start, t.end)
            });
        }
    }

    const activeWin = windows.find(w => w.active);
    windows.sort((a, b) => a.unix - b.unix);

    const embed = new EmbedBuilder()
        .setColor(activeWin ? "#4CAF50" : "#3A8FFF")
        .setTitle(eventName)
        .setThumbnail(eventIcon)
        .addFields({
            name: "🗺 Locations",
            value: maps
        });

    // -----------------------------
    // 🔴 ACTIVE EVENT SECTION
    // -----------------------------
    if (activeWin) {
        const endUnix = toUnix(activeWin.end);

        embed.addFields({
            name: "🟢 **ACTIVE NOW**",
            value: `### __${activeWin.map}__\nEnds: **${discordTime(endUnix)}** (${discordRelative(endUnix)})`
        });

        // future only
        const nowUnix = Math.floor(Date.now() / 1000);
        const future = windows.filter(w =>
            w.unix > nowUnix &&
            !(w.map === activeWin.map && w.start === activeWin.start)
        );

        embed.addFields({
            name: "🔮 Upcoming Windows",
            value: future.slice(0, 5)
                .map(w => `• ${discordTime(w.unix)} — **${w.map}** (${discordRelative(w.unix)})`)
                .join("\n")
        });

        return embed;
    }

    // -----------------------------
    // ⏳ NO ACTIVE EVENT
    // -----------------------------

    const next = windows.find(w => w.unix > Date.now() / 1000);

    embed.addFields(
        {
            name: "⏳ Starts In",
            value: `${discordTime(next.unix)} — ${discordRelative(next.unix)}`
        },
        {
            name: "🔮 Upcoming Windows",
            value: windows
                .filter(w => w.unix > Date.now() / 1000)
                .slice(0, 5)
                .map(w => `• ${discordTime(w.unix)} — **${w.map}** (${discordRelative(w.unix)})`)
                .join("\n")
        }
    );

    return embed;
}
