'use client';

import { useParams } from 'next/navigation';

import { ItemDetail } from '@/components/work/item-detail';

export default function TicketPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  if (!id) return null;
  return <ItemDetail itemId={id} type="ticket" />;
}
