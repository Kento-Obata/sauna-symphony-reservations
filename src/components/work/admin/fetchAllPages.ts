const PAGE_SIZE = 1000;

/**
 * API は1回の取得で最大 1000 行までしか返さないので、無くなるまで続きを取ってつなげる。
 * 途中で順番が入れ替わらないよう、呼び出し側は行が一意に決まる並び順（最後に id など）を付けること
 */
export const fetchAllPages = async <T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> => {
  const rows: T[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await fetchPage(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
};
