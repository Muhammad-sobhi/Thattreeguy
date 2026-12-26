import React, { useRef, useState } from 'react';
import { useEditor, useEditorState, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import {
    Bold, Italic, Underline, Strikethrough, Heading2, Heading3, List, ListOrdered,
    Quote, Minus, Link as LinkIcon, ImagePlus, Undo2, Redo2, Loader2
} from 'lucide-react';
import { storagePath, storageUrl } from '../utils/blog';

// The document stores image paths; the full address is only used for display.
const BlogImage = Image.extend({
    addAttributes() {
        return {
            src: {
                default: null,
                parseHTML: (el) => storagePath(el.getAttribute('src')),
                renderHTML: ({ src }) => ({ src: storageUrl(src) }),
            },
            alt: { default: '' },
        };
    },
    // Images pasted from other websites are ignored; they must be uploaded.
    parseHTML() {
        return [{ tag: `img[src^="${storageUrl('blog/')}"]` }];
    },
    addInputRules() {
        return [];
    },
});

// Keep in step with laravel/app/Services/Blog/BlogContent.php and landing/src/components/article-content.js
const extensions = [
    StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: false,
    }),
    // Text typed right after a link is not part of it.
    Link.extend({ inclusive: false }).configure({ openOnClick: false, defaultProtocol: 'https' }),
    BlogImage,
];

const toHref = (value) => {
    if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(value)) return value;
    if (/^[^\s/]+@[^\s/]+$/.test(value)) return `mailto:${value}`;
    return `https://${value}`;
};

function ToolButton({ label, active = false, ...props }) {
    return (
        <button
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            // Keep the text selection while clicking the toolbar.
            onMouseDown={(e) => e.preventDefault()}
            className={`p-2.5 rounded-xl transition-all disabled:opacity-30 ${
                active ? 'bg-green-600 text-white' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'
            }`}
            {...props}
        />
    );
}

export default function ArticleEditor({ initialContent, onChange, uploadImage }) {
    const fileInputRef = useRef(null);
    const describeNewImage = useRef(false);
    const [uploading, setUploading] = useState(false);
    const [linkValue, setLinkValue] = useState(null); // null = link bar closed

    const editor = useEditor({
        extensions,
        content: initialContent,
        onUpdate: ({ editor }) => onChange(editor.getJSON()),
        editorProps: { attributes: { class: 'article-editor', 'aria-label': 'Article text' } },
    });

    const active = useEditorState({
        editor,
        selector: ({ editor }) => ({
            bold: editor.isActive('bold'),
            italic: editor.isActive('italic'),
            underline: editor.isActive('underline'),
            strike: editor.isActive('strike'),
            h2: editor.isActive('heading', { level: 2 }),
            h3: editor.isActive('heading', { level: 3 }),
            bulletList: editor.isActive('bulletList'),
            orderedList: editor.isActive('orderedList'),
            blockquote: editor.isActive('blockquote'),
            link: editor.isActive('link'),
            image: editor.isActive('image'),
            imageAlt: editor.getAttributes('image').alt || '',
            noSelection: editor.state.selection.empty,
            canUndo: editor.can().undo(),
            canRedo: editor.can().redo(),
        }),
    });

    const run = (command) => () => command(editor.chain().focus()).run();

    const applyLink = () => {
        const value = linkValue.trim();
        const chain = editor.chain().focus().extendMarkRange('link');
        if (value) chain.setLink({ href: toHref(value) }).run();
        else chain.unsetLink().run();
        setLinkValue(null);
    };

    const handleImage = async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        setUploading(true);
        const path = await uploadImage(file);
        setUploading(false);
        if (!path) return;
        describeNewImage.current = true;
        // Insert after the selection instead of replacing the selected text.
        editor.chain().setTextSelection(editor.state.selection.to).setImage({ src: path, alt: '' }).run();
    };

    return (
        <div className="border border-gray-100 rounded-[2rem] bg-white overflow-hidden">
            <div className="border-b border-gray-100">
                <div className="flex flex-wrap items-center gap-1 p-3">
                    <ToolButton label="Heading" active={active.h2} onClick={run(c => c.toggleHeading({ level: 2 }))}><Heading2 size={18} /></ToolButton>
                    <ToolButton label="Subheading" active={active.h3} onClick={run(c => c.toggleHeading({ level: 3 }))}><Heading3 size={18} /></ToolButton>
                    <ToolButton label="Bold" active={active.bold} onClick={run(c => c.toggleBold())}><Bold size={18} /></ToolButton>
                    <ToolButton label="Italic" active={active.italic} onClick={run(c => c.toggleItalic())}><Italic size={18} /></ToolButton>
                    <ToolButton label="Underline" active={active.underline} onClick={run(c => c.toggleUnderline())}><Underline size={18} /></ToolButton>
                    <ToolButton label="Strikethrough" active={active.strike} onClick={run(c => c.toggleStrike())}><Strikethrough size={18} /></ToolButton>
                    <ToolButton label="Bullet list" active={active.bulletList} onClick={run(c => c.toggleBulletList())}><List size={18} /></ToolButton>
                    <ToolButton label="Numbered list" active={active.orderedList} onClick={run(c => c.toggleOrderedList())}><ListOrdered size={18} /></ToolButton>
                    <ToolButton label="Quote" active={active.blockquote} onClick={run(c => c.toggleBlockquote())}><Quote size={18} /></ToolButton>
                    <ToolButton label="Divider" onClick={run(c => c.setHorizontalRule())}><Minus size={18} /></ToolButton>
                    <ToolButton
                        label="Link"
                        active={active.link}
                        disabled={active.image || (active.noSelection && !active.link)}
                        onClick={() => setLinkValue(editor.getAttributes('link').href || '')}
                    ><LinkIcon size={18} /></ToolButton>
                    <ToolButton label="Insert image" disabled={uploading} onClick={() => fileInputRef.current.click()}>
                        {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
                    </ToolButton>
                    <span className="flex-1" />
                    <ToolButton label="Undo" disabled={!active.canUndo} onClick={run(c => c.undo())}><Undo2 size={18} /></ToolButton>
                    <ToolButton label="Redo" disabled={!active.canRedo} onClick={run(c => c.redo())}><Redo2 size={18} /></ToolButton>
                    <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={handleImage} />
                </div>

                {linkValue !== null && (
                    <div className="flex gap-2 px-3 pb-3">
                        <input
                            autoFocus
                            aria-label="Link address"
                            placeholder="https://… (leave empty to remove the link)"
                            className="flex-1 min-w-0 px-4 py-2 bg-gray-50 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-green-500"
                            value={linkValue}
                            onChange={(e) => setLinkValue(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') { e.preventDefault(); applyLink(); }
                                if (e.key === 'Escape') setLinkValue(null);
                            }}
                        />
                        <button type="button" onClick={applyLink} className="px-5 bg-gray-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-green-600 transition-all">Apply</button>
                    </div>
                )}

                {active.image && (
                    <div className="px-3 pb-3">
                        <input
                            // A new image is selected, and typing in the text would replace it. Start in the description instead.
                            ref={(el) => {
                                if (el && describeNewImage.current) {
                                    describeNewImage.current = false;
                                    el.focus();
                                }
                            }}
                            aria-label="Image description"
                            placeholder="Describe this image (helps Google and screen readers)"
                            maxLength={190}
                            className="w-full px-4 py-2 bg-gray-50 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-green-500"
                            value={active.imageAlt}
                            onChange={(e) => editor.commands.updateAttributes('image', { alt: e.target.value })}
                            onKeyDown={(e) => {
                                if (e.key !== 'Enter') return;
                                e.preventDefault();
                                editor.chain().setTextSelection(editor.state.selection.to + 1).focus().run();
                            }}
                        />
                    </div>
                )}
            </div>

            {/* The text scrolls on its own, so the toolbar stays in reach in long articles. */}
            <EditorContent editor={editor} className="max-h-[75vh] overflow-y-auto" />
        </div>
    );
}
