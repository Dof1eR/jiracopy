import { ref } from 'vue';
import { broadcastBoardEvent } from '@/services/boardRealtimeService';

export const useColumnDrag = ({ columns, filteredColumns, workspaceStore, updateColumn }) => {
  const draggedColumn = ref(null);
  const dragOverColumnId = ref(null);
  const dragStartColumnId = ref(null);
  const dragOverSide = ref(null);
  const columnOrderDirty = ref(false);

  const getColumnDropZone = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const relativeX = (event.clientX - rect.left) / rect.width;

    if (relativeX < 1 / 3) return 'left';
    if (relativeX > 2 / 3) return 'right';
    return 'center';
  };

  const reorderColumnsByPosition = (sourceColumns, draggedColumnId, targetColumnId, side) => {
    const draggedIndex = sourceColumns.findIndex(column => column.id === draggedColumnId);
    const targetIndex = sourceColumns.findIndex(column => column.id === targetColumnId);

    if (draggedIndex === -1 || targetIndex === -1) {
      return sourceColumns;
    }

    const reorderedColumns = [...sourceColumns];
    const [movedColumn] = reorderedColumns.splice(draggedIndex, 1);
    const nextIndex = side === 'right'
      ? (draggedIndex < targetIndex ? targetIndex : targetIndex + 1)
      : (draggedIndex < targetIndex ? targetIndex - 1 : targetIndex);

    reorderedColumns.splice(Math.max(0, nextIndex), 0, movedColumn);
    return reorderedColumns;
  };

  const swapColumnsById = (sourceColumns, firstColumnId, secondColumnId) => {
    const firstIndex = sourceColumns.findIndex(column => column.id === firstColumnId);
    const secondIndex = sourceColumns.findIndex(column => column.id === secondColumnId);

    if (firstIndex === -1 || secondIndex === -1) {
      return sourceColumns;
    }

    const swappedColumns = [...sourceColumns];
    [swappedColumns[firstIndex], swappedColumns[secondIndex]] = [swappedColumns[secondIndex], swappedColumns[firstIndex]];
    return swappedColumns;
  };

  const persistColumnOrder = async () => {
    if (!columnOrderDirty.value) return;

    const reordered = columns.value.map((column, index) => ({
      id: column.id,
      column_order: (index + 1) * 100
    }));

    await Promise.all(reordered.map(item =>
      updateColumn(item.id, { column_order: item.column_order })
    ));
    columnOrderDirty.value = false;

    if (workspaceStore?.activeWorkspaceId) {
      await broadcastBoardEvent(workspaceStore.activeWorkspaceId, 'columns:reordered', { columns: reordered });
    }
  };

  const shouldShowColumnDropLeft = (column) => {
    if (dragOverSide.value === 'left') {
      return dragOverColumnId.value === column.id;
    }

    if (dragOverSide.value !== 'right' || !dragOverColumnId.value) {
      return false;
    }

    const targetIndex = filteredColumns.value.findIndex(item => item.id === dragOverColumnId.value);
    const nextColumn = filteredColumns.value[targetIndex + 1];
    return nextColumn?.id === column.id;
  };

  const shouldShowColumnDropRight = (column) => {
    if (dragOverSide.value !== 'right' || dragOverColumnId.value !== column.id) {
      return false;
    }

    const targetIndex = filteredColumns.value.findIndex(item => item.id === column.id);
    return targetIndex === filteredColumns.value.length - 1;
  };

  const handleColumnDragStart = (event, column) => {
    draggedColumn.value = column;
    dragStartColumnId.value = column.id;
    columnOrderDirty.value = false;
    event.dataTransfer.setData('text/plain', JSON.stringify({
      columnId: column.id,
      type: 'column'
    }));
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setDragImage(event.currentTarget, 24, 24);
  };

  const handleColumnDragOver = (event, column) => {
    if (!draggedColumn.value) return;
    if (draggedColumn.value.id === column.id) return;

    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';

    dragOverColumnId.value = column.id;
    dragOverSide.value = getColumnDropZone(event);
  };

  const handleColumnDragLeave = (event, column) => {
    const nextElement = document.elementFromPoint(event.clientX, event.clientY);

    if (event.currentTarget.contains(nextElement)) {
      return;
    }

    if (dragOverColumnId.value === column.id) {
      dragOverColumnId.value = null;
      dragOverSide.value = null;
    }
  };

  const resetColumnDragState = () => {
    draggedColumn.value = null;
    dragOverColumnId.value = null;
    dragStartColumnId.value = null;
    dragOverSide.value = null;
  };

  const handleColumnDrop = async (event, targetColumn) => {
    event.preventDefault();
    event.stopPropagation();

    if (!draggedColumn.value || draggedColumn.value.id === targetColumn.id) {
      await persistColumnOrder();
      resetColumnDragState();
      return;
    }

    if (!dragOverSide.value) {
      await persistColumnOrder();
      resetColumnDragState();
      return;
    }

    const dropZone = dragOverSide.value || getColumnDropZone(event);
    const newColumns = dropZone === 'center'
      ? swapColumnsById(columns.value, draggedColumn.value.id, targetColumn.id)
      : reorderColumnsByPosition(
        columns.value,
        draggedColumn.value.id,
        targetColumn.id,
        dropZone
      );
    const previousColumnIds = columns.value.map(column => column.id);

    if (newColumns.length !== columns.value.length) {
      resetColumnDragState();
      return;
    }

    const hasOrderChanged = newColumns.some((column, index) => column.id !== previousColumnIds[index]);
    if (!hasOrderChanged) {
      resetColumnDragState();
      return;
    }

    columns.value = newColumns;
    columnOrderDirty.value = true;

    await persistColumnOrder();
    resetColumnDragState();
  };

  const handleColumnDragEnd = async () => {
    await persistColumnOrder();
    resetColumnDragState();
  };

  return {
    draggedColumn,
    dragOverColumnId,
    dragOverSide,
    shouldShowColumnDropLeft,
    shouldShowColumnDropRight,
    handleColumnDragStart,
    handleColumnDragOver,
    handleColumnDragLeave,
    handleColumnDrop,
    handleColumnDragEnd
  };
};
