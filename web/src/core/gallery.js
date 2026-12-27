// 展厅级别（前后端共用）：NULL = 仅学生个人展厅；'class' = 入选班级展厅；'school' = 校级精选（同时进班级展厅与校园展厅）
export const EXHIBIT_LEVELS = ['class', 'school'];

export function isExhibitLevel(level) {
  return EXHIBIT_LEVELS.includes(level);
}

// 判断作品记录（含 galleryLevel）是否入选班级展厅
export function isExhibitWork(w) {
  return !!w && isExhibitLevel(w.galleryLevel);
}

// 审核/编辑时由开关推导级别
export function resolveGalleryLevel({ isFeatured, inGallery, galleryLevel } = {}) {
  if (galleryLevel !== undefined) return isExhibitLevel(galleryLevel) ? galleryLevel : null;
  if (isFeatured) return 'school';
  if (inGallery) return 'class';
  return null;
}

// 徽章文案：校级精选 > 入选班级展 > 已通过（仅个人展厅）
export function galleryBadgeOf(w) {
  if (!w) return { key: '', label: '' };
  if (w.isFeatured) return { key: 'school', label: '校级精选' };
  if (isExhibitWork(w)) return { key: 'class', label: '入选班级展' };
  return { key: '', label: '已通过' };
}
