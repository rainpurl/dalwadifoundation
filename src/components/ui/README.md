# Accessible building blocks

Use these for anything new on the pillars, in place of hand-written tags. They look like the rest of
the site and carry the labels, focus and contrast that WCAG 2.2 AA asks for.

| Component | Use it for |
|---|---|
| `Heading` | Any heading. `level` sets the outline, `look` sets the size (`page`, `section`, `card`, `panel`). |
| `Text` | Copy: `body` (paragraphs, lists, links), `lede`, `small`. |
| `TextLink` | A link inside a sentence. |
| `Button` | A button, or a link that looks like one (`href`). `variant` `silver` or `dark`, `size` `md`, `sm` or `icon`. |
| `Field` | A text box, text area or select, with label, hint and error. |
| `ChoiceGroup` | Radio buttons or checkboxes under one question. |
| `FormStatus` | The line where a form says it was sent or what went wrong. |

```astro
---
import Heading from '../components/ui/Heading.astro';
import Text from '../components/ui/Text.astro';
import Button from '../components/ui/Button.astro';
import Field from '../components/ui/Field.astro';
import FormStatus from '../components/ui/FormStatus.astro';
---
<Heading level={3} look="card">Volunteer with the Water pillar</Heading>
<Text><p>Tell us how to reach you.</p></Text>
<form>
  <FormStatus id="volunteer-status" />
  <Field label="Email" name="email" type="email" autocomplete="email" required hint="We only use it to reply." />
  <Button type="submit" variant="dark">Send</Button>
</form>
```

Rules the components cannot check for you:

- Heading levels go down one at a time. Under a pillar title (level 2), start at 3.
- Button and link words say where they go. "Read the 2026 report", not "Click here".
- An error says how to fix the problem: "Enter an email like name@example.com".
- When a form fails, move focus to the first field with an error.
- `live.ts` builds the extra partner buttons itself, since they come from the staff portal. If
  `Button` changes, change `applyContent` in `live.ts` to match.
