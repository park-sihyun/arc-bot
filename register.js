// register.js
import { REST, Routes, SlashCommandBuilder } from "discord.js";
import fs from "fs";

const config = JSON.parse(fs.readFileSync("./config.json", "utf-8"));

const commands = [
  new SlashCommandBuilder()
    .setName("event")
    .setDescription("View details for a specific event")
    .addStringOption(opt =>
      opt.setName("name")
        .setDescription("Event name")
        .setAutocomplete(true)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("current")
    .setDescription("Show all currently active events"),

  new SlashCommandBuilder()
    .setName("map")
    .setDescription("Show all events happening in a specific map")
    .addStringOption(opt =>
      opt.setName("name")
        .setDescription("Map name")
        .setRequired(true)
    )
];

const rest = new REST({ version: "10" }).setToken(config.token);

console.log("Refreshing slash commands...");

await rest.put(
  Routes.applicationCommands(config.clientId),
  { body: commands }
);

console.log("Slash commands registered!");
