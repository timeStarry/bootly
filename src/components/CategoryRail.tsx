import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { restrictToHorizontalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import type { BootlyGroup } from '@/types/bootly';
import { REDUCED_TRANSITION, SPRING_RAIL } from '@/lib/motion';
import { GroupIcon } from './GroupIcon';

interface CategoryRailProps {
  groups: BootlyGroup[];
  activeGroupId: string;
  itemCounts: Record<string, number>;
  totalCount: number;
  reducedMotion: boolean;
  onSelectGroup: (groupId: string) => void;
  onReorderGroups: (newOrder: string[]) => void;
}

interface SortableTabProps {
  group: BootlyGroup;
  slotIndex: number;
  isActive: boolean;
  count: number;
  reducedMotion: boolean;
  onSelect: () => void;
  registerNode: (id: string, node: HTMLButtonElement | null) => void;
}

function SortableTab({
  group,
  slotIndex,
  isActive,
  count,
  reducedMotion,
  onSelect,
  registerNode,
}: SortableTabProps) {
  const [hovered, setHovered] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: group.id });

  const combinedRef = useCallback(
    (node: HTMLButtonElement | null) => {
      setNodeRef(node);
      registerNode(group.id, node);
    },
    [setNodeRef, registerNode, group.id],
  );

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: isDragging ? undefined : transition,
    zIndex: isDragging ? 30 : isActive ? 2 : 1,
    color: isActive || isDragging ? 'var(--text-primary)' : 'var(--text-secondary)',
    background: isDragging
      ? 'var(--surface-tile-hover)'
      : isActive
        ? 'var(--surface-active-fill)'
        : 'transparent',
  };

  const indexLabel = String(slotIndex).padStart(2, '0');

  return (
    <button
      ref={combinedRef}
      type="button"
      onClick={onSelect}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      style={style}
      {...attributes}
      {...listeners}
      role="tab"
      aria-selected={isActive}
      data-locked={isDragging ? 'true' : undefined}
      className={`lm-surface relative h-[30px] sm:h-[32px] px-2.5 sm:px-3 rounded-[2px] flex items-center gap-1.5 shrink-0 whitespace-nowrap text-[12.5px] sm:text-[13px] leading-none cursor-grab active:cursor-grabbing select-none touch-pan-x transition-colors ${
        isActive ? 'font-semibold' : 'font-medium hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
      } ${isDragging ? 'shadow-[var(--shadow-unit-hover)]' : ''}`}
      title={`${indexLabel} ${group.title} (${count} 项) — 拖拽可调整排序`}
    >
      {/* Registration brackets appear on grabbed drag state */}
      {isDragging && (
        <span className="lm-brackets lm-brackets-sm" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      )}

      {/* Active 2px Bottom Vernier Indicator Bar */}
      {isActive && !isDragging && (
        <motion.span
          layoutId="lm-vernier-bar"
          transition={reducedMotion ? REDUCED_TRANSITION : SPRING_RAIL}
          className="absolute left-0 right-0 -bottom-[2px] h-[2px] rounded-none pointer-events-none"
          style={{ background: 'var(--accent-primary)', zIndex: 3 }}
          aria-hidden="true"
        />
      )}

      <span className="relative z-10 flex items-center gap-1.5">
        {/* 4x4px Active Vermilion Micro-LED */}
        {isActive && (
          <motion.span
            initial={reducedMotion ? { scale: 1 } : { scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.16 }}
            className="w-1 h-1 shrink-0"
            style={{ background: 'var(--accent-primary)' }}
            aria-hidden="true"
          />
        )}
        <span
          className="text-[10px] tabular-nums opacity-45 hidden md:inline"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {indexLabel}
        </span>
        <GroupIcon
          name={group.icon}
          size={13}
          active={isActive}
          hovered={hovered}
          reducedMotion={reducedMotion}
          className={isActive ? 'opacity-95' : 'opacity-65'}
        />
        <span>{group.title}</span>
        {isActive && (
          <span
            className="text-[10px] tabular-nums opacity-55 font-normal"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {count}
          </span>
        )}
      </span>
    </button>
  );
}

export function CategoryRail({
  groups,
  activeGroupId,
  itemCounts,
  totalCount,
  reducedMotion,
  onSelectGroup,
  onReorderGroups,
}: CategoryRailProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const tabNodesRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [maskState, setMaskState] = useState<'none' | 'left' | 'right' | 'both'>('none');
  const [allHovered, setAllHovered] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 260,
        tolerance: 6,
      },
    }),
  );

  const registerNode = useCallback((id: string, node: HTMLButtonElement | null) => {
    if (node) {
      tabNodesRef.current.set(id, node);
    } else {
      tabNodesRef.current.delete(id);
    }
  }, []);

  const updateScrollMask = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const canLeft = el.scrollLeft > 4;
    const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    if (canLeft && canRight) setMaskState('both');
    else if (canLeft) setMaskState('left');
    else if (canRight) setMaskState('right');
    else setMaskState('none');
  }, []);

  useEffect(() => {
    updateScrollMask();
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateScrollMask);
    ro.observe(el);
    return () => ro.disconnect();
  }, [groups.length, updateScrollMask]);

  // Smoothly keep the active tab visible when switching via swipe or keyboard
  useEffect(() => {
    const node = tabNodesRef.current.get(activeGroupId);
    if (!node) return;
    node.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeGroupId, reducedMotion]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = groups.findIndex((g) => g.id === active.id);
    const newIndex = groups.findIndex((g) => g.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(groups, oldIndex, newIndex);
    onReorderGroups(reordered.map((g) => g.id));
  };

  const maskClass =
    maskState === 'both'
      ? 'rail-scroll-mask-both'
      : maskState === 'left'
        ? 'rail-scroll-mask-left'
        : maskState === 'right'
          ? 'rail-scroll-mask-right'
          : '';

  const isAllActive = activeGroupId === 'all';

  return (
    <nav
      className="w-full max-w-[1060px] xl:max-w-[1240px] mx-auto px-3.5 sm:px-5 lg:px-7 xl:px-9 mt-2.5 sm:mt-3 lg:mt-3.5"
      style={{ zIndex: 'var(--z-chrome)' }}
      aria-label="站点分类导航"
    >
      <div className="lm-vernier-rail w-full h-[36px] sm:h-[38px] px-1 flex items-center">
        {/* Pinned Non-Draggable '00 全部' Virtual Tab */}
        <button
          ref={(node) => registerNode('all', node)}
          type="button"
          role="tab"
          aria-selected={isAllActive}
          onClick={() => onSelectGroup('all')}
          onPointerEnter={() => setAllHovered(true)}
          onPointerLeave={() => setAllHovered(false)}
          className={`relative h-[30px] sm:h-[32px] px-2.5 sm:px-3 rounded-[2px] flex items-center gap-1.5 shrink-0 whitespace-nowrap text-[12.5px] sm:text-[13px] leading-none cursor-pointer select-none transition-colors ${
            isAllActive
              ? 'font-semibold'
              : 'font-medium hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
          }`}
          style={{
            color: isAllActive ? 'var(--text-primary)' : 'var(--text-secondary)',
            background: isAllActive ? 'var(--surface-active-fill)' : 'transparent',
          }}
          title={`00 全部站点 (${totalCount})`}
        >
          {isAllActive && (
            <motion.span
              layoutId="lm-vernier-bar"
              transition={reducedMotion ? REDUCED_TRANSITION : SPRING_RAIL}
              className="absolute left-0 right-0 -bottom-[2px] h-[2px] rounded-none pointer-events-none"
              style={{ background: 'var(--accent-primary)', zIndex: 3 }}
              aria-hidden="true"
            />
          )}
          <span className="relative z-10 flex items-center gap-1.5">
            {isAllActive && (
              <motion.span
                initial={reducedMotion ? { scale: 1 } : { scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.16 }}
                className="w-1 h-1 shrink-0"
                style={{ background: 'var(--accent-primary)' }}
                aria-hidden="true"
              />
            )}
            <span
              className="text-[10px] tabular-nums opacity-45 hidden md:inline"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              00
            </span>
            <GroupIcon
              name="all"
              size={13.5}
              active={isAllActive}
              hovered={allHovered}
              reducedMotion={reducedMotion}
              className={isAllActive ? 'opacity-95' : 'opacity-70'}
            />
            <span>全部</span>
            <span
              className="text-[10px] tabular-nums opacity-55 font-normal"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {totalCount}
            </span>
          </span>
        </button>

        {/* Hairline Vertical Divider */}
        <span
          className="w-px h-4 mx-1 shrink-0"
          style={{ background: 'var(--divider-hairline)' }}
          aria-hidden="true"
        />

        {/* Scrollable Drag-Reorderable Category Track */}
        <div
          ref={scrollRef}
          role="tablist"
          onScroll={updateScrollMask}
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && scrollRef.current) {
              const el = scrollRef.current;
              if (el.scrollWidth > el.clientWidth) {
                el.scrollLeft += e.deltaY;
              }
            }
          }}
          className={`flex items-center gap-0.5 flex-1 min-w-0 overflow-x-auto overflow-y-visible no-scrollbar h-full ${maskClass}`}
        >
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToHorizontalAxis]}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={groups.map((g) => g.id)}
              strategy={horizontalListSortingStrategy}
            >
              {groups.map((group, idx) => (
                <SortableTab
                  key={group.id}
                  group={group}
                  slotIndex={idx + 1}
                  isActive={activeGroupId === group.id}
                  count={itemCounts[group.id] ?? 0}
                  reducedMotion={reducedMotion}
                  onSelect={() => onSelectGroup(group.id)}
                  registerNode={registerNode}
                />
              ))}
            </SortableContext>
          </DndContext>
        </div>
      </div>
    </nav>
  );
}
