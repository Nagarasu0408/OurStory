import { useEffect, useMemo, useState } from "react";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";

import { apiRequest } from "../lib/api";
import { useAuth } from "../auth/AuthContext";
import type { WritingBlock } from "../types/room";

type BlockSession = {
  token: string;
  documentName: string;
  canEdit: boolean;
  ownerId: string;
  ownerName: string;
};

type Props = {
  roomId: string;
  block: WritingBlock;
  onWordCount: (blockId: string, count: number) => void;
};

const COLLAB_URL = import.meta.env.VITE_COLLAB_URL ?? "ws://localhost:1234";

function getWordCount(text: string) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function colorFromId(id: string) {
  const colors = ["#9b8afb", "#48b8a7", "#e6a45c", "#df7c9b", "#5d9bd8", "#b18ad9"];
  const hash = Array.from(id).reduce((total, character) => total + character.charCodeAt(0), 0);
  return colors[hash % colors.length];
}

function ToolbarButton({
  label,
  active,
  disabled,
  onClick
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`editor-tool${active ? " is-active" : ""}`}
      disabled={disabled}
      onClick={onClick}
      title={label}
      aria-label={label}
    >
      {label}
    </button>
  );
}

function ConnectedBlockEditor({
  provider,
  block,
  session,
  onWordCount
}: {
  provider: HocuspocusProvider;
  block: WritingBlock;
  session: BlockSession;
  onWordCount: (blockId: string, count: number) => void;
}) {
  const { user } = useAuth();
  const [connectionStatus, setConnectionStatus] = useState("connecting");
  const [onlineCount, setOnlineCount] = useState(1);

  const extensions = useMemo(
    () => [
      StarterKit.configure({ undoRedo: false }),
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Collaboration.configure({ document: provider.document }),
      CollaborationCaret.configure({
        provider,
        user: {
          name: user?.name ?? "CoWrite author",
          color: colorFromId(user?.id ?? "cowrite")
        }
      })
    ],
    [provider, user?.id, user?.name]
  );

  const editor = useEditor(
    {
      extensions,
      editable: session.canEdit,
      immediatelyRender: false,
      editorProps: {
        attributes: {
          class: "writing-block-prose",
          spellcheck: "true",
          "aria-label": `Writing block by ${block.owner.name}`
        }
      },
      onCreate: ({ editor: currentEditor }) => {
        onWordCount(block.blockId, getWordCount(currentEditor.getText()));
      },
      onUpdate: ({ editor: currentEditor }) => {
        onWordCount(block.blockId, getWordCount(currentEditor.getText()));
      }
    },
    [provider, session.canEdit, onWordCount]
  );

  useEffect(() => {
    const handleStatus = ({ status }: { status: string }) => setConnectionStatus(status);
    const handleSynced = () => {
      if (editor) onWordCount(block.blockId, getWordCount(editor.getText()));
    };
    const handleAwareness = () => {
      const states = provider.awareness.getStates();
      const users = new Set<string>();

      states.forEach((state: { user?: { id?: string; name?: string } }) => {
        if (state.user?.id) users.add(state.user.id);
      });

      setOnlineCount(Math.max(1, users.size));
    };

    provider.on("status", handleStatus);
    provider.on("synced", handleSynced);
    provider.awareness.on("change", handleAwareness);
    handleAwareness();

    return () => {
      provider.off("status", handleStatus);
      provider.off("synced", handleSynced);
      provider.awareness.off("change", handleAwareness);
    };
  }, [provider, editor, block.blockId, onWordCount]);

  if (!editor) {
    return <div className="writing-block-loading">Preparing your writing space…</div>;
  }

  const toolbarDisabled = !session.canEdit || connectionStatus !== "connected";

  return (
    <article className={`writing-block-card${session.canEdit ? " is-mine" : " is-locked"}`}>
      <header className="writing-block-header">
        <div className="writing-block-author">
          <span className={`writing-block-avatar${session.canEdit ? " own-avatar" : ""}`}>
            {block.owner.name.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <strong>{session.canEdit ? "Your writing block" : `${block.owner.name}'s writing block`}</strong>
            <span>{session.canEdit ? "Only you can edit this block" : "Read-only · owned by this author"}</span>
          </div>
        </div>
        <div className="writing-block-presence">
          <span className={`connection-dot status-${connectionStatus}`} />
          <span>{connectionStatus === "connected" ? `${onlineCount} online` : connectionStatus}</span>
        </div>
      </header>

      {session.canEdit && (
        <div className="writing-toolbar" role="toolbar" aria-label="Text formatting">
          <ToolbarButton label="B" disabled={toolbarDisabled} active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} />
          <ToolbarButton label="I" disabled={toolbarDisabled} active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} />
          <ToolbarButton label="U" disabled={toolbarDisabled} active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()} />
          <span className="toolbar-divider" />
          <ToolbarButton label="H1" disabled={toolbarDisabled} active={editor.isActive("heading", { level: 1 })} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} />
          <ToolbarButton label="H2" disabled={toolbarDisabled} active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
          <span className="toolbar-divider" />
          <ToolbarButton label="• List" disabled={toolbarDisabled} active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} />
          <ToolbarButton label="1. List" disabled={toolbarDisabled} active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
          <span className="toolbar-divider" />
          <ToolbarButton label="↶" disabled={toolbarDisabled} onClick={() => editor.chain().focus().undo().run()} />
          <ToolbarButton label="↷" disabled={toolbarDisabled} onClick={() => editor.chain().focus().redo().run()} />
        </div>
      )}

      <div className="writing-block-content">
        <EditorContent editor={editor} />
        {session.canEdit && editor.isEmpty && (
          <span className="writing-placeholder">Start writing your part of the story…</span>
        )}
      </div>
      <footer className="writing-block-footer">
        <span>{getWordCount(editor.getText())} words</span>
        <span>{session.canEdit ? "Autosaved through live sync" : "You can read this contribution"}</span>
      </footer>
    </article>
  );
}

export default function WritingBlockEditor({ roomId, block, onWordCount }: Props) {
  const { user } = useAuth();
  const [session, setSession] = useState<BlockSession | null>(null);
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      try {
        const result = await apiRequest<BlockSession>(
          `/rooms/${roomId}/blocks/${block.blockId}/token`,
          { method: "POST" }
        );

        if (!result.data) throw new Error("Could not prepare the writing session.");
        if (!cancelled) setSession(result.data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not connect to this writing block.");
        }
      }
    }

    void loadSession();
    return () => { cancelled = true; };
  }, [roomId, block.blockId]);

  useEffect(() => {
    if (!session || !user) return;

    const nextProvider = new HocuspocusProvider({
      url: COLLAB_URL,
      name: session.documentName,
      token: session.token
    });

    nextProvider.awareness.setLocalStateField("user", {
      id: user.id,
      name: user.name,
      color: colorFromId(user.id)
    });

    setProvider(nextProvider);

    return () => {
      nextProvider.destroy();
      setProvider(null);
    };
  }, [session, user]);

  if (error) {
    return <div className="writing-block-error" role="alert">{error}</div>;
  }

  if (!session || !provider) {
    return <div className="writing-block-loading">Connecting to {block.owner.name}'s block…</div>;
  }

  return (
    <ConnectedBlockEditor
      provider={provider}
      block={block}
      session={session}
      onWordCount={onWordCount}
    />
  );
}
