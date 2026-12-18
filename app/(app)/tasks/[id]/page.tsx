'use client';

import { useParams } from 'next/navigation';

import { ItemDetail } from '@/components/work/item-detail';

export default function TaskPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  if (!id) return null;
  return <ItemDetail itemId={id} type="task" />;
}
