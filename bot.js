// bot.js
import {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle
} from "discord.js";

import fs from "fs";
import {
  buildEventEmbed,
  makeDate,
  toUnix,
  discordTime,
  discordRelative,
  formatTime
} from "./eventUtils.js";

const config = JSON.parse(fs.readFileSync("./config.json", "utf-8"));
const { data: events } = JSON.parse(fs.readFileSync("./events.json", "utf-8"));

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);
});

const eventNames = [...new Set(events.map(e => e.name))];

function formatCountdown(unixEnd) {
  const now = Math.floor(Date.now() / 1000);
  let diff = unixEnd - now;

  const h = Math.floor(diff / 3600);
  diff %= 3600;

  const m = Math.floor(diff / 60);
  const s = diff % 60;

  return `${h}h ${m}m ${s}s`;
}

// --------------------------------------------------------
// SINGLE interactionCreate HANDLER (fixes your bug)
// --------------------------------------------------------
client.on("interactionCreate", async interaction => {

  // ---------------- AUTOCOMPLETE ----------------
  if (interaction.isAutocomplete()) {
    const focused = interaction.options.getFocused().toLowerCase();

    const results = eventNames
      .filter(ev => ev.toLowerCase().includes(focused))
      .slice(0, 25)
      .map(ev => ({ name: ev, value: ev }));

    return interaction.respond(results);
  }

  // ---------------- SLASH COMMANDS ----------------
  if (interaction.isChatInputCommand()) {

    // ---------------- /event ----------------
    if (interaction.commandName === "event") {
      const name = interaction.options.getString("name");
      const embed = buildEventEmbed(name, events);
      if (!embed)
        return interaction.reply({ content: "Event not found.", ephemeral: true });

      const select = new StringSelectMenuBuilder()
        .setCustomId("event_select")
        .setPlaceholder("Choose another event")
        .addOptions(eventNames.map(n => ({ label: n, value: n })));

      const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("event_prev")
          .setLabel("◀ Previous")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId("event_refresh")
          .setLabel("🔄 Refresh")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId("event_next")
          .setLabel("Next ▶")
          .setStyle(ButtonStyle.Secondary)
      );

      return interaction.reply({
        embeds: [embed],
        components: [
          new ActionRowBuilder().addComponents(select),
          buttons
        ]
      });
    }

    // ---------------- /current ----------------
    if (interaction.commandName === "current") {
      const now = new Date();
      const active = [];

      for (const ev of events) {
        for (const t of ev.times) {
          const start = makeDate(t.start);
          const end = makeDate(t.end);

          // Handle 24:00 → next day 00:00
          if (t.end === "24:00") {
            end.setDate(end.getDate() + 1);
            end.setHours(0, 0, 0, 0);
          }

          if (now >= start && now <= end) {
            active.push({
              ...ev,
              start,
              end,
              unixEnd: Math.floor(end.getTime() / 1000)
            });
          }
        }
      }

      if (!active.length) {
        return interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setColor("#888")
              .setTitle("No Active Events")
              .setDescription("There are no events happening right now.")
          ]
        });
      }

      // Build embeds (one per event)
      const embeds = active.map(ev => {
        const remaining = formatCountdown(ev.unixEnd);

        return new EmbedBuilder()
          .setColor("#4CAF50")
          .setTitle(`🟢 ${ev.name}`)
          .setThumbnail(ev.icon)                       // 👈 ICON FIX
          .setDescription(
            `📍 **Location:** ${ev.map}\n` +
            `🕒 **Ends:** ${formatTime(ev.end.toTimeString().slice(0, 5))}\n` +
            `⏳ **Remaining:** ${remaining}`
          );
      });

      return interaction.reply({ embeds });
    }


    // ---------------- /map ----------------
    if (interaction.commandName === "map") {
      const mapName = interaction.options.getString("name");
      const mapEvents = events.filter(e => e.map === mapName);

      if (!mapEvents.length)
        return interaction.reply({ content: "No events for this map.", ephemeral: true });

      const embed = new EmbedBuilder()
        .setColor("#3A8FFF")
        .setTitle(`🗺️ Events at __**${mapName}**__`);

      const now = new Date();
      let activeSection = "";

      for (const ev of mapEvents) {
        for (const t of ev.times) {
          const start = makeDate(t.start);
          const end = makeDate(t.end);

          if (t.end === "24:00") {
            end.setDate(end.getDate() + 1);
            end.setHours(0, 0);
          }

          const unixStart = toUnix(t.start);
          const unixEnd = Math.floor(end.getTime() / 1000);
          const active = now >= start && now <= end;

          if (active) {
            activeSection += `🟢 __**${ev.name}**__\nEnds: ${discordTime(unixEnd)} (${discordRelative(unixEnd)})\n\n`;
          }

          embed.addFields({
            name: `${ev.name} (${formatTime(t.start)} - ${formatTime(t.end)})`,
            value: active
              ? `🟢 **ACTIVE NOW** — Ends ${discordTime(unixEnd)}`
              : `${discordTime(unixStart)} (${discordRelative(unixStart)})`
          });
        }
      }

      if (activeSection) {
        embed.setDescription(activeSection);
        embed.setColor("#4CAF50");
      }

      return interaction.reply({ embeds: [embed] });
    }
  }

  // ---------------- COMPONENTS ----------------
  if (interaction.isStringSelectMenu() || interaction.isButton()) {
    let name;

    if (interaction.isStringSelectMenu()) {
      name = interaction.values[0];
    } else {
      const current = interaction.message.embeds[0].title;
      const index = eventNames.indexOf(current);

      name = {
        event_prev: eventNames[(index - 1 + eventNames.length) % eventNames.length],
        event_next: eventNames[(index + 1) % eventNames.length],
        event_refresh: current
      }[interaction.customId];
    }

    const updated = buildEventEmbed(name, events);

    return interaction.update({
      embeds: [updated],
      components: interaction.message.components
    });
  }
});

client.login(config.token);
