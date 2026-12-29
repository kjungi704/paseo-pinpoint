# Pinpoint for Paseo

Select a passage in an agent's reply and ask a follow-up about that exact text. Pinpoint keeps each quote and question together in the chat composer so you can send several follow-ups with your next message.

## Install

Pinpoint runs on Paseo desktop and web and requires Paseo 0.22.3 or newer.

1. Open **Settings → Plugins** on the host running your agent and enable plugins.
2. Install **Chat Polish** (`lthieu96/chat-polish`) on that host and turn on its text selection menu.
3. Install Pinpoint from GitHub.

   ```bash
   paseo plugin add git:kjungi704/paseo-pinpoint:plugins/pinpoint
   ```

   You can also paste `git:kjungi704/paseo-pinpoint:plugins/pinpoint` into **Plugin source** in Paseo.

## Ask a follow-up

1. Drag to select text within one agent reply.
2. Click **Pinpoint** next to **Quote** in the selection menu.
3. Enter a question and click **Add question** or press **⌘ Enter**.
4. Repeat for any other passages. Each question has its own attachment pill. Click its **×** to remove it.
5. Write your message and send it normally. Paseo delivers all remaining Pinpoint questions with that message in the same turn.

Each attachment contains the selected passage and your question. For example:

```text
> The worker retries the job after a delay.

Question: How is the retry delay calculated?
```

## Screenshots

**Write a question about a selected passage**

![Pinpoint question editor with the selected passage above the question](plugins/pinpoint/assets/question.png)

**Review questions before sending**

![Three Pinpoint questions in the composer's expanded attachment list](plugins/pinpoint/assets/attachments.png)

## Compatibility and data

Pinpoint reads the text you select in a visible agent reply and uses that reply's composer to attach your question. Paseo handles draft attachments and sends their text to the configured agent provider when you send the message. Pinpoint makes no external network requests of its own.

The selection button integrates with Chat Polish's desktop and web selection menu. Changes to that menu in a future Chat Polish release may affect the integration. Select text within a single reply so Pinpoint can identify the destination composer.

## Troubleshooting

- **Pinpoint is missing from the selection menu.** Check that Pinpoint and Chat Polish are running on the same host, that Chat Polish's selection menu is enabled, and that the selection stays within one agent reply.
- **Where are my questions?** Look for the attachment pills in the composer of the chat where you selected the passage.
- **Check your installation.** Run `paseo plugin ls pinpoint` to see its status or `paseo plugin logs pinpoint` for load errors.

## Develop locally

```bash
cd plugins/pinpoint
npm ci
npm run typecheck
paseo plugin install "$PWD"
```

After editing, run the type check again and load the change with `paseo plugin reload pinpoint`.
