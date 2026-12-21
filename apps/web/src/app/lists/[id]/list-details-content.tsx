'use client';

import type { CustomListDetail } from '@movies/api/custom-lists';
import { canReorderList } from '@movies/api/list-order';
import { regionPreferenceSchema } from '@movies/api/preferences';
import {
  useCustomListsDetails,
  useCustomListsMoveItemMutation,
} from '@movies/api/react/use-custom-lists-query';
import type { WatchProvider } from '@movies/api/tmdb-types/watch-provider';
import { Button } from '@movies/ui/components/button';
import { Edit, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { parseAsArrayOf, parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useState } from 'react';

import { DeleteListButton } from '@/components/delete-list-button';
import { EditListDialog } from '@/components/edit-list-dialog';
import { ListDetailsLoadingSkeleton } from '@/components/list-details-loading';
import { ListErrorState } from '@/components/list-error-state';
import { ListHeaderRow } from '@/components/list-header-row';
import { ListItemsGrid } from '@/components/list-items-grid';
import { ListToolbar } from '@/components/list-toolbar';
import { PaginationControls } from '@/components/pagination-controls';
import { PosterSkeletonGrid } from '@/components/poster-skeleton-grid';
import { ReorderButtonSlot } from '@/components/reorder-button';
import SectionTitle from '@/components/section-title';
import { UnavailableListItems } from '@/components/unavailable-list-items';
import { useReorderableItems } from '@/hooks/use-reorderable-items';
import { apiListItem, type ApiListItem as ListItem } from '@/lib/api-list-items';
import { ITEMS_PER_PAGE } from '@/lib/config';
import { activeWatchProviderFilter } from '@/lib/watch-provider-search-params';

type ListDetailsData = CustomListDetail & { allItems: ListItem[] };

type ListDetailsContentProps = {
  listId: string;
  userId?: string;
  watchProviders: WatchProvider[];
  userRegion: string;
};

/**
 * Client component that handles the list details page content with React Query.
 * Uses nuqs to manage URL state, which automatically triggers React Query refetches.
 */
export function ListDetailsContent({
  listId,
  userId,
  watchProviders,
  userRegion,
}: ListDetailsContentProps) {
  const [urlState, setUrlState] = useQueryStates(
    {
      page: parseAsInteger.withDefault(1),
      with_watch_providers: parseAsArrayOf(parseAsInteger).withDefault([]),
      watch_region: parseAsString.withDefault(userRegion),
    },
    {
      history: 'push',
    },
  );

  const page = urlState.page;

  // Normalized exactly like the server shell computes them, so the query key
  // matches the prefetch after hydration.
  const { activeProviders, activeRegion } = activeWatchProviderFilter(
    urlState.with_watch_providers,
    urlState.watch_region,
  );
  const isProviderFiltered = activeProviders !== undefined;
  const providerIds = activeProviders ?? [];

  const {
    data: list,
    isLoading,
    isError,
    isPlaceholderData,
    isFetching,
    refetch,
  } = useCustomListsDetails(userId ?? '', {
    listId,
    page,
    providerIds,
    region: regionPreferenceSchema.shape.region.parse(activeRegion ?? userRegion),
  });

  const needsPageReconciliation = list && list.currentPage !== page;
  useEffect(() => {
    if (needsPageReconciliation && !isError && !isPlaceholderData) {
      void setUrlState({ page: list.currentPage }, { history: 'replace' });
    }
  }, [list, isError, isPlaceholderData, needsPageReconciliation, setUrlState]);

  // Without this, a failed fetch (e.g. a provider availability outage) leaves
  // the skeleton up forever.
  if (isError) {
    return <ListErrorState />;
  }

  if (isLoading || !list) {
    return <ListDetailsLoadingSkeleton />;
  }

  const displayList: ListDetailsData = { ...list, allItems: list.items.map(apiListItem) };
  const canReorder = canReorderList({ page, providerIds }, list, isFetching || isPlaceholderData);

  return (
    <>
      {!isPlaceholderData && (
        <UnavailableListItems
          count={list.unavailableItems}
          retry={() => {
            void refetch();
          }}
        />
      )}
      <ListDetailsView
        list={displayList}
        page={list.currentPage}
        userId={userId}
        watchProviders={watchProviders}
        userRegion={userRegion}
        isProviderFiltered={isProviderFiltered}
        isPlaceholderData={isPlaceholderData}
        canReorder={canReorder}
      />
    </>
  );
}

interface ListDetailsViewProps {
  list: ListDetailsData;
  page: number;
  userId?: string;
  watchProviders: WatchProvider[];
  userRegion: string;
  isProviderFiltered: boolean;
  canReorder: boolean;
  isPlaceholderData: boolean;
}

function ListDetailsView({
  list,
  page,
  userId,
  watchProviders,
  userRegion,
  isProviderFiltered,
  canReorder,
  isPlaceholderData,
}: ListDetailsViewProps) {
  const [isEditing, setIsEditing] = useState(false);
  const moveMutation = useCustomListsMoveItemMutation();
  const offset = (page - 1) * ITEMS_PER_PAGE;
  const showPagination = !isPlaceholderData && list.itemCount > 0 && list.totalPages > 1;
  const { localItems, isPending, move } = useReorderableItems(
    list.allItems,
    offset,
    async (itemId, globalIndex) => {
      await moveMutation.mutateAsync({ itemId, position: globalIndex });
    },
  );

  return (
    <div data-slot="list-details" aria-busy={isPlaceholderData} className="@container w-full">
      <ListDetailsHeader
        listName={list.name}
        listId={list.id}
        listDescription={list.description}
        listEmoji={list.emoji}
        itemCount={list.itemCount}
        isEditing={isEditing}
        onToggleEditing={() => setIsEditing((value) => !value)}
        watchProviders={watchProviders}
        userRegion={userRegion}
        canReorder={canReorder}
      />

      <ListDetailsBody
        isLoading={isPlaceholderData}
        list={list}
        items={localItems}
        offset={offset}
        isPending={isPending}
        isEditing={isEditing && canReorder}
        isProviderFiltered={isProviderFiltered}
        onMove={move}
        userId={userId}
      />

      {showPagination && <PaginationControls totalPages={list.totalPages} />}
    </div>
  );
}

function ListDetailsBody({
  isLoading,
  list,
  items,
  offset,
  isPending,
  isEditing,
  isProviderFiltered,
  onMove,
  userId,
}: {
  isLoading: boolean;
  list: ListDetailsData;
  items: ListItem[];
  offset: number;
  isPending: boolean;
  isEditing: boolean;
  isProviderFiltered: boolean;
  onMove: (id: string, toIndex: number) => void;
  userId?: string;
}) {
  if (isLoading) {
    return <PosterSkeletonGrid />;
  }

  if (list.itemCount === 0) {
    return <EmptyListState emoji={list.emoji} />;
  }

  if (items.length === 0 && isProviderFiltered && list.unavailableItems === 0) {
    return <FilteredEmptyListState emoji={list.emoji} />;
  }

  return (
    <ListItemsGrid
      items={items}
      offset={offset}
      itemCount={list.itemCount}
      isPending={isPending}
      editing={isEditing}
      onMove={onMove}
      userId={userId}
      listId={list.id}
    />
  );
}

interface ListDetailsHeaderProps {
  listName: string;
  listId: string;
  listDescription: string | null;
  listEmoji: string;
  itemCount: number;
  isEditing: boolean;
  onToggleEditing: () => void;
  watchProviders: WatchProvider[];
  userRegion: string;
  canReorder: boolean;
}

function ListDetailsHeader({
  listName,
  listId,
  listDescription,
  listEmoji,
  itemCount,
  isEditing,
  onToggleEditing,
  watchProviders,
  userRegion,
  canReorder,
}: ListDetailsHeaderProps) {
  return (
    <div className="mb-8 flex flex-col gap-4">
      <ListHeaderRow
        title={<SectionTitle>{listName}</SectionTitle>}
        actions={
          <>
            <ReorderButtonSlot
              isAvailable={itemCount > 0 && canReorder}
              isEditing={isEditing}
              onToggleEditing={onToggleEditing}
            />
            <EditListDialog
              listId={listId}
              listName={listName}
              listDescription={listDescription}
              listEmoji={listEmoji}
            >
              <Button
                variant="outline"
                className="size-11 gap-2 p-0 sm:h-10 sm:w-auto sm:px-3"
                aria-label="Edit List"
                title="Edit List"
              >
                <Edit className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Edit</span>
              </Button>
            </EditListDialog>
            <DeleteListButton
              listId={listId}
              listName={listName}
              itemCount={itemCount}
              redirectAfterDelete
            >
              <Button
                variant="ghost"
                className="size-11 gap-2 p-0 text-muted-foreground hover:text-destructive sm:h-10 sm:w-auto sm:px-3"
                aria-label="Delete List"
                title="Delete List"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Delete</span>
              </Button>
            </DeleteListButton>
          </>
        }
      />

      <div className="h-12 overflow-hidden">
        {listDescription && <p className="line-clamp-2 text-muted-foreground">{listDescription}</p>}
      </div>

      <ListToolbar
        watchProviders={watchProviders}
        userRegion={userRegion}
        mediaTypeControls={null}
      />
    </div>
  );
}

function FilteredEmptyListState({ emoji }: { emoji: string }) {
  return (
    <div className="py-12 text-center">
      <div className="mb-4 text-6xl opacity-50">{emoji}</div>
      <h2 className="mb-2 text-xl font-semibold">
        Nothing in this list is on the selected watch providers
      </h2>
      <p className="mb-6 text-zinc-400">
        Try other watch providers or clear the filter to see everything
      </p>
    </div>
  );
}

function EmptyListState({ emoji }: { emoji: string }) {
  return (
    <div className="py-12 text-center">
      <div className="mb-4 text-6xl opacity-50">{emoji}</div>
      <h2 className="mb-2 text-xl font-semibold">This list is empty</h2>
      <p className="mb-6 text-zinc-400">
        Add movies, TV shows, or people by clicking the list button on any content
      </p>
      <Link
        href="/discover"
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90"
      >
        Explore Movies & TV Shows
      </Link>
    </div>
  );
}
