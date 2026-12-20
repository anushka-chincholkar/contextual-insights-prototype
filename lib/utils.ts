import { createCn } from "cn/config"

/*
 * Class merging that knows the brief's custom type scale and shadows.
 * Without this, `cn("text-title-card text-primary")` treats both as text colours and
 * silently drops the size. Always import cn from "@/lib/utils", never from "cn" directly.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["kpi", "title-page", "title-section", "title-card", "body", "body-sm", "caption", "mono"] },
      ],
      shadow: [{ shadow: ["card", "pop"] }],
    },
  },
})
