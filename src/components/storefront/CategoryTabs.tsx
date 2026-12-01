import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCategories } from '@/hooks/queries/useCategories'

export const ALL_CATEGORIES = 'all'

interface CategoryTabsProps {
  value: string
  onValueChange: (slug: string) => void
}

const TRIGGER =
  'eyebrow h-auto flex-none rounded-none border-0 border-b border-transparent bg-transparent px-0 pb-1.5 text-muted-foreground shadow-none data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none'

/** Category filter driven entirely by the `categories` table, styled as underlined text links. */
export function CategoryTabs({ value, onValueChange }: CategoryTabsProps) {
  const { data: categories, isLoading } = useCategories()

  if (isLoading) return <Skeleton className="h-5 w-64" />

  return (
    <Tabs value={value} onValueChange={onValueChange}>
      <TabsList className="h-auto gap-8 rounded-none bg-transparent p-0">
        <TabsTrigger value={ALL_CATEGORIES} className={TRIGGER}>
          All
        </TabsTrigger>
        {categories?.map((category) => (
          <TabsTrigger key={category.id} value={category.slug} className={TRIGGER}>
            {category.name}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
