export type CommandPlatform = "whatsapp" | "discord" | "both";
export type CommandRisk = "low" | "moderate" | "high";

export interface CommandContext {
  platform: CommandPlatform;
  actorId: string;
  chatId: string;
  isOwner: boolean;
  isAdmin: boolean;
  args: string[];
  reply(text: string): Promise<void>;
}

export interface NovaraCommand {
  name: string;
  aliases?: string[];
  description: string;
  platform: CommandPlatform;
  risk: CommandRisk;
  ownerOnly?: boolean;
  adminOnly?: boolean;
  execute(context: CommandContext): Promise<void>;
}
