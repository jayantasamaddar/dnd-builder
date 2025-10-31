"use client";

import {
  DragDropBuilder,
  DragDropBuilderProps,
  DragAndDropBuilderProvider,
} from "@/components/DnDBuilder";

export function DnD() {
  const palette: Required<DragDropBuilderProps>["palette"] = [
    {
      key: "section",
      title: "Section",
      isContainer: true,
      defaultProps: { style: "padding:10px" },
      settingsSchema: [
        { name: "style", label: "Inline CSS", type: "textarea" },
      ],
    },
    {
      key: "text",
      title: "Text",
      defaultProps: { text: "Hello" },
      settingsSchema: [{ name: "text", label: "Text", type: "textarea" }],
    },
    {
      key: "image",
      title: "Image",
      defaultProps: { src: "", alt: "" },
      settingsSchema: [
        { name: "src", label: "Image URL", type: "text" },
        { name: "alt", label: "Alt text", type: "text" },
      ],
    },
    {
      key: "button",
      title: "Button",
      defaultProps: { label: "Click me" },
      settingsSchema: [{ name: "label", label: "Label", type: "text" }],
    },
  ];

  return (
    <DragAndDropBuilderProvider>
      <DragDropBuilder
        palette={palette}
        initialLayout={[]}
        onSubmit={({ nodes, html }) => console.log("submit", nodes, html)}
        actions={
          [
            // {
            //   key: "view",
            //   title: "View",
            //   onClick: () => alert("View action clicked"),
            // },
            // {
            //   key: "submit",
            //   title: "Submit",
            //   onClick: () => alert("Submit action clicked"),
            // },
          ]
        }
      />
    </DragAndDropBuilderProvider>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <DnD />
    </div>
  );
}
