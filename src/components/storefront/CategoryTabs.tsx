import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCategories } from '@/hooks/queries/useCategories'

export const ALL_CATEGORIES = 'all'

interface CategoryTabsProps {
  value: string
  onValueChange: (slug: string) => void
}

/** Category filter driven entirely by the `categories` table. */
export function CategoryTabs({ value, onValueChange }: CategoryTabsProps) {
  const { data: categories, isLoading } = useCategories()

  if (isLoading) return <Skeleton className="h-9 w-72" />

  return (
    <Tabs value={value} onValueChange={onValueChange}>
      <TabsList>
        <TabsTrigger value={ALL_CATEGORIES}>All</TabsTrigger>
        {categories?.map((category) => (
          <TabsTrigger key={category.id} value={category.slug}>
            {category.name}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
