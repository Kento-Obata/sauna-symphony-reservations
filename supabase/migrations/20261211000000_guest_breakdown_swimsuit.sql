-- 予約(貸切・イベント)に、男女の人数と水着レンタルの枚数を持たせる。
--   male_count / female_count                      男性・女性の人数(合計は guest_count と同じ)
--   swimsuit_male_count / swimsuit_female_count    水着レンタルの枚数(0 = 持参)
-- 4つは「全部入っている」か「全部 null(未回答)」のどちらか。
-- 聞くのは利用日が 2027-02-01 以降の予約(画面側の src/utils/guestBreakdown.ts で切り替える)。
--
-- 貸切の水着は無料。イベントは有料・当日の現地払いで、単価は event_option_items の
-- code = 'swimsuit' の品目(当日の会計と同じ元データ)。イベント予約には予約時点の単価を
-- swimsuit_unit_price に残し、あとで単価を変えても、案内した金額のまま会計に載せる。

alter table public.reservations
  add column if not exists male_count integer,
  add column if not exists female_count integer,
  add column if not exists swimsuit_male_count integer,
  add column if not exists swimsuit_female_count integer;

alter table public.event_reservations
  add column if not exists male_count integer,
  add column if not exists female_count integer,
  add column if not exists swimsuit_male_count integer,
  add column if not exists swimsuit_female_count integer,
  add column if not exists swimsuit_unit_price integer;

alter table public.reservations
  drop constraint if exists reservations_guest_breakdown_check;
alter table public.reservations
  add constraint reservations_guest_breakdown_check check (
    (male_count is null and female_count is null
      and swimsuit_male_count is null and swimsuit_female_count is null)
    or (
      male_count is not null and female_count is not null
      and swimsuit_male_count is not null and swimsuit_female_count is not null
      and male_count >= 0 and female_count >= 0
      and male_count + female_count = guest_count
      and swimsuit_male_count between 0 and male_count
      and swimsuit_female_count between 0 and female_count
    )
  );

alter table public.event_reservations
  drop constraint if exists event_reservations_guest_breakdown_check;
alter table public.event_reservations
  add constraint event_reservations_guest_breakdown_check check (
    (male_count is null and female_count is null
      and swimsuit_male_count is null and swimsuit_female_count is null)
    or (
      male_count is not null and female_count is not null
      and swimsuit_male_count is not null and swimsuit_female_count is not null
      and male_count >= 0 and female_count >= 0
      and male_count + female_count = guest_count
      and swimsuit_male_count between 0 and male_count
      and swimsuit_female_count between 0 and female_count
    )
  );

alter table public.event_reservations
  drop constraint if exists event_reservations_swimsuit_unit_price_check;
alter table public.event_reservations
  add constraint event_reservations_swimsuit_unit_price_check
  check (swimsuit_unit_price is null or swimsuit_unit_price >= 0);

-- 人数(guest_count)だけが後から変わって内訳と合わなくなったら、内訳を未回答に戻す。
-- 内訳を知らない経路(LINE からの変更など)で人数を直しても、古い内訳が残らないようにする。
-- 人数と内訳を同時に正しく書きかえた場合は何もしない
create or replace function public.reset_guest_breakdown_on_count_change()
returns trigger
language plpgsql
as $$
begin
  if new.guest_count is distinct from old.guest_count
     and new.male_count is not null
     and new.male_count + new.female_count <> new.guest_count then
    new.male_count := null;
    new.female_count := null;
    new.swimsuit_male_count := null;
    new.swimsuit_female_count := null;
  end if;
  return new;
end;
$$;

drop trigger if exists reservations_reset_guest_breakdown on public.reservations;
create trigger reservations_reset_guest_breakdown
  before update on public.reservations
  for each row execute function public.reset_guest_breakdown_on_count_change();

drop trigger if exists event_reservations_reset_guest_breakdown on public.event_reservations;
create trigger event_reservations_reset_guest_breakdown
  before update on public.event_reservations
  for each row execute function public.reset_guest_breakdown_on_count_change();

-- ============ イベント: 水着の品目の目印 ============
-- 予約フォームや会計への自動反映が参照する品目を、名前ではなく code で決める(名前を変えても切れない)
alter table public.event_option_items add column if not exists code text;
create unique index if not exists event_option_items_code_key
  on public.event_option_items (code) where code is not null;

update public.event_option_items
set code = 'swimsuit'
where id = (
    select id from public.event_option_items
    where name = '水着'
    order by active desc, created_at
    limit 1
  )
  and not exists (select 1 from public.event_option_items where code = 'swimsuit');

-- ============ イベント: 確定した予約の水着を、当日の会計に最初から載せる ============
-- 予約が confirmed になったとき(現地払いは作成時、事前決済は支払い完了時)に1度だけ動く。
-- 会計の行は当日スタッフが増減できる(event_tab_add_item)。精算済みの会計には触らない。
-- ここで失敗しても予約の確定は止めない(会計はあとから手で直せるが、確定の失敗は取り返せない)
create or replace function public.event_reservation_prefill_swimsuit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_qty integer := coalesce(new.swimsuit_male_count, 0) + coalesce(new.swimsuit_female_count, 0);
  v_item_id uuid;
  v_price integer;
  v_event_id uuid;
  v_tab_id uuid;
  v_settled_at timestamptz;
begin
  if v_qty <= 0 then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'confirmed' then
    return new;
  end if;

  begin
    select id, price into v_item_id, v_price from event_option_items where code = 'swimsuit';
    if v_item_id is null then
      return new;
    end if;
    select event_id into v_event_id from event_slots where id = new.slot_id;

    insert into event_tabs (event_id, event_reservation_id)
    values (v_event_id, new.id)
    on conflict (event_reservation_id) do nothing;

    select id, settled_at into v_tab_id, v_settled_at
    from event_tabs where event_reservation_id = new.id;

    if v_tab_id is not null and v_settled_at is null then
      insert into event_tab_lines (tab_id, item_id, quantity, unit_price)
      values (v_tab_id, v_item_id, least(v_qty, 99), coalesce(new.swimsuit_unit_price, v_price))
      on conflict (tab_id, item_id) do nothing;
    end if;
  exception when others then
    raise warning 'event_reservation_prefill_swimsuit failed for reservation %: %', new.id, sqlerrm;
  end;

  return new;
end;
$$;

revoke all on function public.event_reservation_prefill_swimsuit() from public, anon, authenticated;

drop trigger if exists event_reservations_prefill_swimsuit on public.event_reservations;
create trigger event_reservations_prefill_swimsuit
  after insert or update of status on public.event_reservations
  for each row
  when (new.status = 'confirmed')
  execute function public.event_reservation_prefill_swimsuit();

-- ============ イベント当日の画面: 男女の人数と水着の内訳も返す ============
-- (会計の行は「水着 3」のように合計だけなので、男性用・女性用の枚数は予約から出す)
create or replace function public.event_tab_board(p_token uuid, p_event_id uuid default null)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_is_admin boolean := event_tab_auth(p_token);
  v_event_id uuid := p_event_id;
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_events json;
  v_default_id uuid;
begin
  -- 選べるイベント: スタッフは前後1日に枠があるもの。管理者は全部（今日に近い順）
  select json_agg(json_build_object('id', id, 'title', title, 'first_date', first_date) order by dist, first_date desc),
         (array_agg(id order by dist, first_date desc))[1]
  into v_events, v_default_id
  from (
    select e.id, e.title, min(s.date) as first_date, min(abs(s.date - v_today)) as dist
    from events e join event_slots s on s.event_id = e.id
    where v_is_admin or s.date between v_today - 1 and v_today + 1
    group by e.id, e.title
  ) ev;

  if v_event_id is null then
    v_event_id := v_default_id;
  elsif not (v_is_admin or event_tab_event_in_window(v_event_id)) then
    raise exception 'event_not_available' using errcode = 'P0001';
  end if;

  return json_build_object(
    'is_admin', v_is_admin,
    'items', coalesce((
      select json_agg(json_build_object('id', i.id, 'name', i.name, 'price', i.price) order by i.sort_order, i.created_at)
      from event_option_items i where i.active
    ), '[]'::json),
    'events', coalesce(v_events, '[]'::json),
    'event', (
      select json_build_object('id', e.id, 'title', e.title, 'price_per_person', e.price_per_person)
      from events e where e.id = v_event_id
    ),
    'slots', coalesce((
      select json_agg(json_build_object('id', s.id, 'date', s.date, 'start_time', s.start_time, 'end_time', s.end_time)
                      order by s.date, s.start_time)
      from event_slots s where s.event_id = v_event_id
    ), '[]'::json),
    'guests', coalesce((
      select json_agg(g order by g->>'date', g->>'start_time', g->>'created_at')
      from (
        -- 予約のお客さん（確定のみ）+ 会計がまだなくても一覧に出す
        select json_build_object(
          'key', 'r:' || r.id,
          'reservation_id', r.id,
          'tab_id', t.id,
          'guest_name', r.guest_name,
          'guest_count', r.guest_count,
          'male_count', r.male_count,
          'female_count', r.female_count,
          'swimsuit_male_count', r.swimsuit_male_count,
          'swimsuit_female_count', r.swimsuit_female_count,
          'reservation_code', r.reservation_code,
          'payment_status', r.payment_status,
          'payment_method', r.payment_method,
          'total_price', r.total_price,
          'slot_id', s.id,
          'date', s.date,
          'start_time', s.start_time,
          'end_time', s.end_time,
          'created_at', r.created_at,
          'settled_at', t.settled_at,
          'settled_amount', t.settled_amount,
          'lines', coalesce((
            select json_agg(json_build_object('item_id', l.item_id, 'quantity', l.quantity, 'unit_price', l.unit_price))
            from event_tab_lines l where l.tab_id = t.id
          ), '[]'::json)
        ) as g
        from event_reservations r
        join event_slots s on s.id = r.slot_id
        left join event_tabs t on t.event_reservation_id = r.id
        where s.event_id = v_event_id and r.status = 'confirmed'
        union all
        -- 当日飛び込み
        select json_build_object(
          'key', 't:' || t.id,
          'reservation_id', null,
          'tab_id', t.id,
          'guest_name', t.guest_name,
          'guest_count', t.guest_count,
          'male_count', null,
          'female_count', null,
          'swimsuit_male_count', null,
          'swimsuit_female_count', null,
          'reservation_code', null,
          'payment_status', null,
          'payment_method', null,
          'total_price', null,
          'slot_id', s.id,
          'date', s.date,
          'start_time', s.start_time,
          'end_time', s.end_time,
          'created_at', t.created_at,
          'settled_at', t.settled_at,
          'settled_amount', t.settled_amount,
          'lines', coalesce((
            select json_agg(json_build_object('item_id', l.item_id, 'quantity', l.quantity, 'unit_price', l.unit_price))
            from event_tab_lines l where l.tab_id = t.id
          ), '[]'::json)
        ) as g
        from event_tabs t
        left join event_slots s on s.id = t.slot_id
        where t.event_id = v_event_id and t.event_reservation_id is null
      ) sub
    ), '[]'::json)
  );
end;
$$;
