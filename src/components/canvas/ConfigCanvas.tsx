import { Index } from "solid-js";
import PlusIcon from "lucide-solid/icons/plus";
import TrashIcon from "lucide-solid/icons/trash";
import Button from "../ui/Button";
import Input from "../ui/Input";
import Switch from "../ui/Switch";
import { nextUid } from "../../utils/yamlEngine";
import type { ConfigTemplateData, ContactLink } from "../../types/template";

interface ConfigCanvasProps {
  config: ConfigTemplateData;
  onUpdateConfig: (updater: (prev: ConfigTemplateData) => ConfigTemplateData) => void;
}

export default function ConfigCanvas(props: ConfigCanvasProps) {
  const updateContactLink = (id: string, patch: Partial<ContactLink>) => {
    props.onUpdateConfig((prev) => ({
      ...prev,
      contact_links: prev.contact_links.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      class="space-y-4 rounded-lg border border-border-default bg-canvas-default p-5"
    >
      <div class="flex items-start justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h2 class="text-sm font-semibold text-fg-default">
            Blank Issues Routing (`blank_issues_enabled`)
          </h2>
          <p class="text-xs text-fg-muted mt-0.5">
            When disabled, contributors must choose a template or contact link.
          </p>
        </div>
        <Switch
          id="field-config-blank"
          label="Allow blank issues"
          checked={props.config.blank_issues_enabled}
          onChange={(checked) =>
            props.onUpdateConfig((prev) => ({ ...prev, blank_issues_enabled: checked }))
          }
        />
      </div>

      <div class="flex items-center justify-between">
        <span class="text-xs font-semibold uppercase tracking-wider text-fg-muted">
          Contact Links ({props.config.contact_links.length})
        </span>
        <Button
          variety="secondary"
          size="sm"
          onClick={() =>
            props.onUpdateConfig((prev) => ({
              ...prev,
              contact_links: [
                ...prev.contact_links,
                {
                  id: nextUid("lnk"),
                  name: "Community Discussions",
                  url: "https://github.com/owner/repo/discussions",
                  about: "Ask usage questions and share ideas",
                },
              ],
            }))
          }
        >
          <PlusIcon size={13} />
          Add Contact Link
        </Button>
      </div>

      <Index each={props.config.contact_links}>
        {(link, idx) => (
          <div
            id={`contact-card-${link().id}`}
            class="rounded-md border border-border-default p-3.5 space-y-2.5 bg-canvas-subtle/40 dark:bg-canvas-subtle/40"
          >
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium text-fg-muted">
                Link #{idx + 1}
              </span>
              <Button
                variety="danger"
                size="icon"
                aria-label="Remove contact link"
                onClick={() => {
                  const targetId = link().id;
                  props.onUpdateConfig((prev) => ({
                    ...prev,
                    contact_links: prev.contact_links.filter((c) => c.id !== targetId),
                  }));
                }}
              >
                <TrashIcon size={13} />
              </Button>
            </div>
            <div class="grid sm:grid-cols-2 gap-2.5">
              <div class="space-y-1">
                <label
                  for={`contact-name-${link().id}`}
                  class="text-xs font-medium text-fg-default"
                >
                  Name <span class="text-danger-fg">*</span>
                </label>
                <Input
                  id={`contact-name-${link().id}`}
                  value={link().name}
                  invalid={!link().name.trim()}
                  placeholder="Name (e.g., Security Advisories)"
                  onInput={(e) => updateContactLink(link().id, { name: e.currentTarget.value })}
                />
              </div>
              <div class="space-y-1">
                <label
                  for={`contact-url-${link().id}`}
                  class="text-xs font-medium text-fg-default"
                >
                  Target URL <span class="text-danger-fg">*</span>
                </label>
                <Input
                  id={`contact-url-${link().id}`}
                  mono
                  value={link().url}
                  invalid={!link().url.trim() || !/^https?:\/\/.+/i.test(link().url.trim())}
                  placeholder="https://..."
                  onInput={(e) => updateContactLink(link().id, { url: e.currentTarget.value })}
                />
              </div>
            </div>
            <div class="space-y-1">
              <label
                for={`contact-about-${link().id}`}
                class="text-xs font-medium text-fg-default"
              >
                About <span class="text-danger-fg">*</span>
              </label>
              <Input
                id={`contact-about-${link().id}`}
                value={link().about}
                invalid={!link().about.trim()}
                placeholder="Short description shown on /issues/new/choose"
                onInput={(e) => updateContactLink(link().id, { about: e.currentTarget.value })}
              />
            </div>
          </div>
        )}
      </Index>
    </div>
  );
}
