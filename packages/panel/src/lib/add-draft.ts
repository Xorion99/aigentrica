// What is written in «Add project» and not yet sent (F177): in this window's memory, so a change of language or of page
// does not lose it. Never in the address or in storage: it is a path of the user's computer.
import type { NewProjectForm } from "@/lib/new-project";

let folder = "";
export const keptFolder = (): string => folder;
export const keepFolder = (path: string): void => void (folder = path);

/** Only the fields the user wrote in «New project»; null when there are none, as after «Continue». */
let form: Partial<NewProjectForm> | null = null;
export const keptForm = (): Partial<NewProjectForm> | null => form;
export const keepForm = (written: Partial<NewProjectForm> | null): void => void (form = written);
