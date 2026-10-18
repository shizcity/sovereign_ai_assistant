import { useState } from "react";
import { Archive, BookOpen, CheckCircle2, FilePlus2, Pencil, Power, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

type PrivateMemory = {
  uuid: string;
  title: string;
  content: string;
  category: string;
  isEnabled: boolean;
};

type ContextPack = {
  uuid: string;
  name: string;
  description: string | null;
  content: string;
  isEnabled: boolean;
};

type ContextSelectorProps = {
  memoryUuids: string[];
  contextPackUuids: string[];
  onMemoryUuidsChange: (uuids: string[]) => void;
  onContextPackUuidsChange: (uuids: string[]) => void;
  onManage: () => void;
};

const toggleUuid = (items: string[], uuid: string, limit: number) => {
  if (items.includes(uuid)) return items.filter((item) => item !== uuid);
  return items.length < limit ? [...items, uuid] : items;
};

export function AgentContextSelector({ memoryUuids, contextPackUuids, onMemoryUuidsChange, onContextPackUuidsChange, onManage }: ContextSelectorProps) {
  const memoriesQuery = trpc.glowAgents.contexts.memories.list.useQuery();
  const packsQuery = trpc.glowAgents.contexts.packs.list.useQuery();
  const memories = (memoriesQuery.data ?? []).filter((memory: any) => memory.isEnabled) as PrivateMemory[];
  const packs = (packsQuery.data ?? []).filter((pack: any) => pack.isEnabled) as ContextPack[];
  const selectedCount = memoryUuids.length + contextPackUuids.length;

  return (
    <section className="rounded-xl border border-violet-300/20 bg-violet-500/[0.055] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3">
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet-400/10 text-violet-200"><BookOpen className="h-4.5 w-4.5" /></span>
          <div>
            <h3 className="text-sm font-medium text-white">Use private memory or a context pack</h3>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">Only items you select for this run are copied into its private, auditable snapshot. Nothing is loaded automatically.</p>
          </div>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={onManage} className="border-violet-300/25 bg-transparent text-violet-100 hover:bg-violet-400/10">Manage library</Button>
      </div>

      {(memories.length > 0 || packs.length > 0) ? <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between gap-2"><p className="text-xs font-medium uppercase tracking-wide text-violet-200/80">Private memories</p><span className="text-xs text-slate-500">{memoryUuids.length}/6</span></div>
          <div className="mt-2 space-y-2">
            {memories.map((memory) => {
              const selected = memoryUuids.includes(memory.uuid);
              return <button key={memory.uuid} type="button" onClick={() => {
                const next = toggleUuid(memoryUuids, memory.uuid, 6);
                if (!selected && next.length === memoryUuids.length) toast.info("Choose up to six memories per run.");
                else onMemoryUuidsChange(next);
              }} className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition ${selected ? "border-violet-300/50 bg-violet-400/10" : "border-white/10 bg-black/10 hover:border-white/25"}`}>
                <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border ${selected ? "border-violet-200 bg-violet-300 text-slate-950" : "border-slate-500"}`}>{selected && <CheckCircle2 className="h-3 w-3" />}</span>
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-white">{memory.title}</span><span className="mt-0.5 block line-clamp-2 text-xs leading-5 text-slate-400">{memory.content}</span></span>
              </button>;
            })}
            {memories.length === 0 && <p className="rounded-lg border border-dashed border-white/10 p-3 text-xs leading-5 text-slate-500">No enabled memories yet.</p>}
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between gap-2"><p className="text-xs font-medium uppercase tracking-wide text-violet-200/80">Reusable context packs</p><span className="text-xs text-slate-500">{contextPackUuids.length}/3</span></div>
          <div className="mt-2 space-y-2">
            {packs.map((pack) => {
              const selected = contextPackUuids.includes(pack.uuid);
              return <button key={pack.uuid} type="button" onClick={() => {
                const next = toggleUuid(contextPackUuids, pack.uuid, 3);
                if (!selected && next.length === contextPackUuids.length) toast.info("Choose up to three context packs per run.");
                else onContextPackUuidsChange(next);
              }} className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition ${selected ? "border-violet-300/50 bg-violet-400/10" : "border-white/10 bg-black/10 hover:border-white/25"}`}>
                <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border ${selected ? "border-violet-200 bg-violet-300 text-slate-950" : "border-slate-500"}`}>{selected && <CheckCircle2 className="h-3 w-3" />}</span>
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-white">{pack.name}</span><span className="mt-0.5 block line-clamp-2 text-xs leading-5 text-slate-400">{pack.description || pack.content}</span></span>
              </button>;
            })}
            {packs.length === 0 && <p className="rounded-lg border border-dashed border-white/10 p-3 text-xs leading-5 text-slate-500">No enabled context packs yet.</p>}
          </div>
        </div>
      </div> : <div className="mt-4 rounded-lg border border-dashed border-violet-300/15 p-4 text-xs leading-5 text-slate-400">Create a memory for a durable fact or preference, or a pack for a reusable brief, guardrail, or reference set.</div>}
      <p className="mt-4 text-xs leading-5 text-slate-500"><span className="font-medium text-slate-300">{selectedCount ? `${selectedCount} item${selectedCount === 1 ? "" : "s"} selected.` : "Nothing selected."}</span> Disable stops future selection; it does not alter existing run snapshots. Delete the related run to remove its stored copy.</p>
    </section>
  );
}

type AgentContextLibraryProps = { onBack: () => void };

export function AgentContextLibrary({ onBack }: AgentContextLibraryProps) {
  const utils = trpc.useUtils();
  const memoriesQuery = trpc.glowAgents.contexts.memories.list.useQuery();
  const packsQuery = trpc.glowAgents.contexts.packs.list.useQuery();
  const [memoryEditingUuid, setMemoryEditingUuid] = useState<string | null>(null);
  const [memoryTitle, setMemoryTitle] = useState("");
  const [memoryContent, setMemoryContent] = useState("");
  const [memoryCategory, setMemoryCategory] = useState("note");
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [packEditingUuid, setPackEditingUuid] = useState<string | null>(null);
  const [packName, setPackName] = useState("");
  const [packDescription, setPackDescription] = useState("");
  const [packContent, setPackContent] = useState("");
  const [packEnabled, setPackEnabled] = useState(true);

  const refresh = () => {
    void utils.glowAgents.contexts.memories.list.invalidate();
    void utils.glowAgents.contexts.packs.list.invalidate();
  };
  const resetMemory = () => { setMemoryEditingUuid(null); setMemoryTitle(""); setMemoryContent(""); setMemoryCategory("note"); setMemoryEnabled(true); };
  const resetPack = () => { setPackEditingUuid(null); setPackName(""); setPackDescription(""); setPackContent(""); setPackEnabled(true); };

  const createMemory = trpc.glowAgents.contexts.memories.create.useMutation({ onSuccess: () => { refresh(); resetMemory(); toast.success("Private memory saved"); }, onError: (error) => toast.error(error.message) });
  const updateMemory = trpc.glowAgents.contexts.memories.update.useMutation({ onSuccess: () => { refresh(); resetMemory(); toast.success("Private memory updated"); }, onError: (error) => toast.error(error.message) });
  const deleteMemory = trpc.glowAgents.contexts.memories.delete.useMutation({ onSuccess: () => { refresh(); toast.success("Private memory deleted"); }, onError: (error) => toast.error(error.message) });
  const createPack = trpc.glowAgents.contexts.packs.create.useMutation({ onSuccess: () => { refresh(); resetPack(); toast.success("Context pack saved"); }, onError: (error) => toast.error(error.message) });
  const updatePack = trpc.glowAgents.contexts.packs.update.useMutation({ onSuccess: () => { refresh(); resetPack(); toast.success("Context pack updated"); }, onError: (error) => toast.error(error.message) });
  const deletePack = trpc.glowAgents.contexts.packs.delete.useMutation({ onSuccess: () => { refresh(); toast.success("Context pack deleted"); }, onError: (error) => toast.error(error.message) });

  const submitMemory = () => {
    if (memoryTitle.trim().length < 2 || memoryContent.trim().length < 1) return toast.error("Add a clear title and the memory text.");
    const value = { title: memoryTitle.trim(), content: memoryContent.trim(), category: memoryCategory as "note" | "preference" | "constraint" | "reference" | "profile", isEnabled: memoryEnabled };
    if (memoryEditingUuid) updateMemory.mutate({ uuid: memoryEditingUuid, ...value });
    else createMemory.mutate(value);
  };
  const submitPack = () => {
    if (packName.trim().length < 2 || packContent.trim().length < 1) return toast.error("Add a pack name and its context.");
    const value = { name: packName.trim(), description: packDescription.trim() || undefined, content: packContent.trim(), isEnabled: packEnabled };
    if (packEditingUuid) updatePack.mutate({ uuid: packEditingUuid, ...value });
    else createPack.mutate({ name: value.name, description: value.description, content: value.content });
  };

  const memories = (memoriesQuery.data ?? []) as PrivateMemory[];
  const packs = (packsQuery.data ?? []) as ContextPack[];
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><button onClick={onBack} className="mb-3 text-sm text-slate-400 hover:text-white">← Back to Agents</button><h2 className="text-xl font-semibold text-white">Private Context Library</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-400">Store private facts, preferences, briefs, and guardrails. They are never shared between customers or loaded into a run unless you select them.</p></div>
      <span className="rounded-full border border-violet-300/20 bg-violet-400/10 px-3 py-1 text-xs font-medium text-violet-100">Customer-controlled</span>
    </div>
    <div className="grid gap-6 xl:grid-cols-2">
      <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
        <div className="flex items-center gap-2"><Archive className="h-5 w-5 text-violet-200" /><h3 className="font-semibold text-white">Private memories</h3></div>
        <p className="mt-2 text-sm leading-6 text-slate-400">Use for stable facts, personal preferences, constraints, and recurring reference notes.</p>
        <div className="mt-5 space-y-3"><Label htmlFor="agent-memory-title" className="text-slate-200">Title</Label><Input id="agent-memory-title" value={memoryTitle} onChange={(event) => setMemoryTitle(event.target.value)} maxLength={120} placeholder="e.g. Preferred customer profile" className="border-white/12 bg-black/20 text-white placeholder:text-slate-600" /><div className="flex items-center gap-3"><Label htmlFor="agent-memory-category" className="text-slate-200">Type</Label><select id="agent-memory-category" value={memoryCategory} onChange={(event) => setMemoryCategory(event.target.value)} className="h-9 rounded-md border border-white/12 bg-black/20 px-2 text-sm text-white"><option value="note">Note</option><option value="preference">Preference</option><option value="constraint">Constraint</option><option value="reference">Reference</option><option value="profile">Profile</option></select><div className="ml-auto flex items-center gap-2"><Label htmlFor="agent-memory-enabled" className="text-xs text-slate-400">Enabled</Label><Switch id="agent-memory-enabled" checked={memoryEnabled} onCheckedChange={setMemoryEnabled} className="data-[state=checked]:bg-violet-300" /></div></div><Textarea value={memoryContent} onChange={(event) => setMemoryContent(event.target.value)} maxLength={2000} placeholder="Write a factual, useful reference for your Agent." className="min-h-28 border-white/12 bg-black/20 text-white placeholder:text-slate-600" /><p className="text-right text-xs text-slate-500">{memoryContent.length}/2000</p><div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={resetMemory} className="border-white/15 bg-transparent text-white hover:bg-white/10">Cancel</Button><Button type="button" onClick={submitMemory} disabled={createMemory.isPending || updateMemory.isPending} className="bg-violet-300 text-slate-950 hover:bg-violet-200"><FilePlus2 className="mr-2 h-4 w-4" />{memoryEditingUuid ? "Update memory" : "Save memory"}</Button></div></div>
        <div className="mt-6 space-y-2">{memories.map((memory) => <div key={memory.uuid} className={`rounded-xl border p-3 ${memory.isEnabled ? "border-white/10 bg-black/10" : "border-white/5 bg-black/5 opacity-60"}`}><div className="flex items-start gap-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-medium text-white">{memory.title}</p><span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] uppercase tracking-wide text-slate-400">{memory.category}</span>{!memory.isEnabled && <span className="text-[10px] uppercase tracking-wide text-amber-200">Disabled</span>}</div><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">{memory.content}</p></div><div className="flex gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${memory.title}`} onClick={() => { setMemoryEditingUuid(memory.uuid); setMemoryTitle(memory.title); setMemoryContent(memory.content); setMemoryCategory(memory.category); setMemoryEnabled(memory.isEnabled); }} className="h-8 w-8 text-slate-400 hover:bg-white/10 hover:text-white"><Pencil className="h-3.5 w-3.5" /></Button><Button size="icon" variant="ghost" aria-label={`${memory.isEnabled ? "Disable" : "Enable"} ${memory.title}`} onClick={() => updateMemory.mutate({ uuid: memory.uuid, title: memory.title, content: memory.content, category: memory.category as "note" | "preference" | "constraint" | "reference" | "profile", isEnabled: !memory.isEnabled })} className="h-8 w-8 text-slate-400 hover:bg-white/10 hover:text-white"><Power className="h-3.5 w-3.5" /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${memory.title}`} onClick={() => { if (window.confirm("Delete this private memory? Existing run snapshots are not changed.")) deleteMemory.mutate({ uuid: memory.uuid }); }} className="h-8 w-8 text-slate-400 hover:bg-red-500/10 hover:text-red-200"><Trash2 className="h-3.5 w-3.5" /></Button></div></div></div>)}{!memoriesQuery.isLoading && memories.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-slate-500">No private memories yet.</p>}</div>
      </section>
      <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
        <div className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-cyan-200" /><h3 className="font-semibold text-white">Reusable context packs</h3></div>
        <p className="mt-2 text-sm leading-6 text-slate-400">Use packs for a reusable brief, brand guardrails, customer profile, or reference set that belongs together.</p>
        <div className="mt-5 space-y-3"><Label htmlFor="agent-pack-name" className="text-slate-200">Pack name</Label><Input id="agent-pack-name" value={packName} onChange={(event) => setPackName(event.target.value)} maxLength={120} placeholder="e.g. Brand voice and positioning" className="border-white/12 bg-black/20 text-white placeholder:text-slate-600" /><Label htmlFor="agent-pack-description" className="text-slate-200">Description <span className="font-normal text-slate-500">(optional)</span></Label><Input id="agent-pack-description" value={packDescription} onChange={(event) => setPackDescription(event.target.value)} maxLength={600} placeholder="What this pack should help the Agent understand" className="border-white/12 bg-black/20 text-white placeholder:text-slate-600" /><div className="flex items-center justify-between gap-3"><Label htmlFor="agent-pack-content" className="text-slate-200">Context</Label><div className="flex items-center gap-2"><Label htmlFor="agent-pack-enabled" className="text-xs text-slate-400">Enabled</Label><Switch id="agent-pack-enabled" checked={packEnabled} onCheckedChange={setPackEnabled} className="data-[state=checked]:bg-cyan-400" /></div></div><Textarea id="agent-pack-content" value={packContent} onChange={(event) => setPackContent(event.target.value)} maxLength={6000} placeholder="Include the reference material, guardrails, or brief you want to select as a unit." className="min-h-36 border-white/12 bg-black/20 text-white placeholder:text-slate-600" /><p className="text-right text-xs text-slate-500">{packContent.length}/6000</p><div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={resetPack} className="border-white/15 bg-transparent text-white hover:bg-white/10">Cancel</Button><Button type="button" onClick={submitPack} disabled={createPack.isPending || updatePack.isPending} className="bg-cyan-400 text-slate-950 hover:bg-cyan-300"><FilePlus2 className="mr-2 h-4 w-4" />{packEditingUuid ? "Update pack" : "Save pack"}</Button></div></div>
        <div className="mt-6 space-y-2">{packs.map((pack) => <div key={pack.uuid} className={`rounded-xl border p-3 ${pack.isEnabled ? "border-white/10 bg-black/10" : "border-white/5 bg-black/5 opacity-60"}`}><div className="flex items-start gap-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-medium text-white">{pack.name}</p>{!pack.isEnabled && <span className="text-[10px] uppercase tracking-wide text-amber-200">Disabled</span>}</div><p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">{pack.description || pack.content}</p></div><div className="flex gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${pack.name}`} onClick={() => { setPackEditingUuid(pack.uuid); setPackName(pack.name); setPackDescription(pack.description || ""); setPackContent(pack.content); setPackEnabled(pack.isEnabled); }} className="h-8 w-8 text-slate-400 hover:bg-white/10 hover:text-white"><Pencil className="h-3.5 w-3.5" /></Button><Button size="icon" variant="ghost" aria-label={`${pack.isEnabled ? "Disable" : "Enable"} ${pack.name}`} onClick={() => updatePack.mutate({ uuid: pack.uuid, name: pack.name, description: pack.description || undefined, content: pack.content, isEnabled: !pack.isEnabled })} className="h-8 w-8 text-slate-400 hover:bg-white/10 hover:text-white"><Power className="h-3.5 w-3.5" /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${pack.name}`} onClick={() => { if (window.confirm("Delete this context pack? Existing run snapshots are not changed.")) deletePack.mutate({ uuid: pack.uuid }); }} className="h-8 w-8 text-slate-400 hover:bg-red-500/10 hover:text-red-200"><Trash2 className="h-3.5 w-3.5" /></Button></div></div></div>)}{!packsQuery.isLoading && packs.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-slate-500">No context packs yet.</p>}</div>
      </section>
    </div>
    <section className="rounded-xl border border-amber-300/15 bg-amber-500/[0.045] p-4 text-xs leading-5 text-amber-50/85"><span className="font-medium text-amber-100">Private-context lifecycle:</span> selected items are copied into a specific run and sent only to the models needed to generate that run. Disabling or deleting an item prevents future selection; it does not rewrite existing reports, snapshots, or refinements. Delete related runs if you need those stored copies removed.</section>
  </div>;
}
