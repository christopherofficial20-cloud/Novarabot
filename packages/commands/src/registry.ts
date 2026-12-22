import type { NovaraCommand } from "./types.js";

export class CommandRegistry {
  private readonly commands = new Map<string, NovaraCommand>();

  register(command: NovaraCommand): void {
    const names = [command.name, ...(command.aliases ?? [])].map((name) => name.toLowerCase());
    for (const name of names) {
      if (this.commands.has(name)) throw new Error(`Duplicate command or alias: ${name}`);
    }
    for (const name of names) this.commands.set(name, command);
  }

  get(name: string): NovaraCommand | undefined {
    return this.commands.get(name.toLowerCase());
  }

  list(): NovaraCommand[] {
    return [...new Set(this.commands.values())].sort((a, b) => a.name.localeCompare(b.name));
  }

  async execute(name: string, context: Parameters<NovaraCommand["execute"]>[0]): Promise<boolean> {
    const command = this.get(name);
    if (!command) return false;
    if (command.ownerOnly && !context.isOwner) {
      await context.reply("This command is restricted to the bot owner.");
      return true;
    }
    if (command.adminOnly && !context.isAdmin && !context.isOwner) {
      await context.reply("Administrator permission is required.");
      return true;
    }
    if (command.platform !== "both" && command.platform !== context.platform) {
      await context.reply("This command is not available on this platform.");
      return true;
    }
    await command.execute(context);
    return true;
  }
}
