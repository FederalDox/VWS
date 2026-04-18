const { Client, GatewayIntentBits, EmbedBuilder, REST, Routes, SlashCommandBuilder } = require('discord.js');

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const commands = [
  new SlashCommandBuilder()
    .setName('vouch')
    .setDescription('Submit a vouch for a product')
    .addUserOption(opt => opt.setName('user').setDescription('User you are vouching for').setRequired(true))
    .addIntegerOption(opt => opt.setName('stars').setDescription('Star rating 1-5').setRequired(true).setMinValue(1).setMaxValue(5))
    .addStringOption(opt => opt.setName('review').setDescription('Your review').setRequired(true))
    .addStringOption(opt => opt.setName('product').setDescription('Product name').setRequired(false))
].map(cmd => cmd.toJSON());

let totalVouches = 0;

async function fixSpelling(text) {
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 300,
        messages: [{ role: 'user', content: `Fix only spelling/grammar in this short review. Keep the tone and slang exactly. Return ONLY the corrected text, no quotes.\n\n${text}` }]
      })
    });
    const data = await res.json();
    return data.content?.[0]?.text?.trim() || text;
  } catch {
    return text;
  }
}

client.once('ready', async () => {
  console.log(`PX4 online as ${client.user.tag}`);

  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
  try {
    await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
    console.log('Slash commands registered');
  } catch (e) {
    console.error('Command registration failed:', e);
  }
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== 'vouch') return;

  await interaction.deferReply();

  const targetUser = interaction.options.getUser('user');
  const stars = interaction.options.getInteger('stars');
  const review = interaction.options.getString('review');
  const product = interaction.options.getString('product') || 'Not specified';

  const fixedReview = await fixSpelling(review);
  totalVouches++;

  const starStr = '⭐'.repeat(stars);

  const embed = new EmbedBuilder()
    .setColor(0xED4245)
    .setTitle('New Vouch Received')
    .setDescription(`<@${targetUser.id}> has submitted a vouch!`)
    .addFields(
      { name: 'Product', value: product, inline: false },
      { name: 'Review', value: fixedReview, inline: false },
      { name: 'Stars', value: starStr, inline: false }
    )
    .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
    .setFooter({ text: `PX4 • Total vouches: ${totalVouches}`, iconURL: client.user.displayAvatarURL() })
    .setTimestamp();

  await interaction.editReply({ embeds: [embed] });
});

client.login(process.env.DISCORD_TOKEN);
