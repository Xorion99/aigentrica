# Dev Room: terminal, app and agents' questions in one view

This guide explains what is in the Dev Room, how to connect your app and what risks remain when you open a terminal in the browser. It is for people who develop with Claude Code and AIgentrica.

[Italiano](../it/dev-room.md) · [The Dev Room on aigentrica.it](https://aigentrica.it/en/dev-room)

## In short

The Dev Room is the view of the [panel](local-panel.md) where you develop. It keeps together three things that usually sit in different windows: the terminal, the app you are building and the agents' questions.

![The Dev Room: the app on localhost, the terminal in the project folder and, on the right, a question from an agent.](../images/dev-room-en.png)

*The screenshot shows a sample project, with made-up data.*

## Where it works

| System | Terminal | App and questions |
|---|---|---|
| macOS | yes, with zsh or bash | yes |
| Windows | yes, with PowerShell, cmd or Git Bash | yes |
| Linux | not yet: use your own | yes |

The full view needs a window at least 1024 pixels wide. Below that, you see the terminals and a bar to open the rest.

## The first terminal

1. In the panel open the project, then **Dev Room**.
2. Press **New terminal**. The first time you read a notice about the risks, the same ones [described below](#risks-that-remain).
3. Your system shows a window with a 6-digit code: type it in the page. The code proves that you are the one in front of the browser, and is asked once per browser, at every start of the panel.
4. Your computer's shell opens in the project's folder. Type `claude`, or whatever you need.

It is a real terminal: what you run uses your access and has its own costs, as in any other terminal. AIgentrica starts no commands, never writes in it, and neither saves nor sends what appears there.

Terminals stay open when you change view or project. They close with the page, after a confirmation. If you paste several lines at once, the panel asks before passing them to the shell. You can keep eight open in all, counting every project.

## Connecting your app

1. Start the app in the terminal, as you usually do, for example with `npm run dev`.
2. In **Environment** type its port, for example `3000`, or an address such as `localhost:5173/app`.
3. Press **Connect**. If the app does not answer yet, the panel tries again every 5 seconds.

Then choose the device (phone, tablet or computer) and what to look at:

| View | What it shows |
|---|---|
| **Prototype** | the screen designed in the [Design Studio](design-studio.md) |
| **App** | your app |
| **Compare** | the two side by side, to see whether the result is what was approved |

**Full view** opens them at real size. Only `localhost` addresses are accepted: a published site cannot be connected.

### If the app does not show

- **“Not responding”**: the app is off, or the port is a different one.
- **“Can't open here”**: the app does not allow being shown inside another page. Use **Open in the browser**.
- **Signing in does not work**: inside the panel the browser usually does not send the app's cookies. Use **Open in the browser**.

## Answering while you work

On the right there are three tabs:

- **Agents' questions**: choose an option, or write in “Other”, and press “Send”;
- **Conversation**: the latest messages of the running sessions;
- **Decisions**: the ones to make and your latest answers.

A new question does not move you away from what you are looking at: the number on the tab goes up. Screens are not approved here: **Open in Design Studio** takes you to the right place.

## Risks that remain

A terminal in the browser is handy, but open it knowing this:

- **Browser extensions.** An extension that can read and change every site can also use the terminal. With Chrome, Edge or Brave open the panel from its [icon](local-panel.md#opening-it): it uses a separate profile, without extensions. With another browser use a profile without extensions.
- **The app you connect.** It runs in an isolated frame and cannot read the panel or the terminal. After a click, however, it can hold on to the keyboard, and some keys meant for the terminal may reach it. Connect only apps you trust.
- **Third-party code.** The terminal uses [node-pty](https://github.com/microsoft/node-pty), a Microsoft library already included in the package. Its files are checked at every release and are loaded only when you open a terminal.
- **Shared Windows computers.** If several users are signed in to the same computer at once, the terminal's internal connection has the default Windows permissions.

## Removing the terminal

In Claude Code run `/mcp__aigentrica__configure`, turn off “Terminal in the panel” and restart the panel. App and questions keep working. The other options: [Configuration](reference/configuration.md).

## Useful details

- **Keyboard.** Ctrl+Shift+E leaves the terminal, so you can move around the page again. There is a screen reader mode.
- **Browser.** Showing the terminal needs WebGL, which recent browsers already have turned on.
- **Restarting the panel.** It closes all terminals, including those of other projects: first it tells you how many there are and asks you to confirm. A Claude Code conversation is resumed with `claude --resume`.
- **Environment variables.** The shell has yours, without those of the Claude Code session that started the panel.
- **Git Bash on Windows.** If it is installed only for your user, put its path in the environment variable `CLAUDE_CODE_GIT_BASH_PATH`.

---

Back to [The local panel](local-panel.md) · Continue with [Design Studio](design-studio.md) · [README](../../README.md)
