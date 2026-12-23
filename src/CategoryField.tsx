import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Separator } from '@/components/ui/separator'
import { cancelCategory, selectCategory, type Draft } from './draft'
import { unknown, type Category } from './model'

type Props = {
  draft: Draft
  categories: Category[]
  heldId?: number
  set: (draft: Draft) => void
}

export default function CategoryField({ draft, categories, heldId, set }: Props) {
  const picker = useRef<HTMLSelectElement>(null)
  const { custom } = draft

  function create() {
    // A held offer and a new comparison can both have an unsaved category.
    let id: number
    do {
      id = 13 + crypto.getRandomValues(new Uint32Array(1))[0]
    } while (categories.some((c) => c.id === id) || heldId === id)
    set(selectCategory(draft, { ...unknown, id, name: '', basis: 'as sold' }, true))
  }

  function cancel() {
    set(cancelCategory(draft))
    requestAnimationFrame(() => picker.current?.focus())
  }

  function choose(id: number) {
    const category = categories.find((c) => c.id === id)
    if (category) set(selectCategory(draft, category))
  }

  function rename(name: string) {
    if (!custom) return
    const category = { ...custom.category, name: name.trim() }
    set({ ...draft, custom: { ...custom, category } })
  }

  return (
    <div className="category-row">
      {custom ? (
        <label>
          <span>Category name</span>
          <Input
            autoFocus
            maxLength={500}
            required
            defaultValue={custom.category.name}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
      ) : (
        <label>
          <span>Category</span>
          <NativeSelect
            ref={picker}
            aria-label="Category"
            value={draft.p.category}
            onChange={(e) => choose(Number(e.target.value))}
          >
            <NativeSelectOption disabled value={-1}>
              Choose category
            </NativeSelectOption>
            {categories.map((c) => (
              <NativeSelectOption key={c.id} value={c.id}>
                {c.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      )}
      <Separator orientation="vertical" />
      <Button
        type="button"
        variant="ghost"
        aria-description={custom ? 'Restore the previous category' : 'Create a category'}
        onClick={custom ? cancel : create}
      >
        {custom ? 'Cancel' : 'New'}
      </Button>
    </div>
  )
}
