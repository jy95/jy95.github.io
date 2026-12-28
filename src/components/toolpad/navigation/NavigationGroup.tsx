"use client";

// React / Next.js / third-party libraries
import { useId, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { useTranslations } from "next-intl";

import Divider from "@mui/material/Divider";
import ListSubheader from "@mui/material/ListSubheader";
import Collapse from "@mui/material/Collapse";
import List from "@mui/material/List";

// Project utilities and shared modules (@/)
import { usePathname } from "@/i18n/routing";

// Navigation feature
import { leafPaths, navigationKey, resolveNavigationPath, selectedNavigationPath } from "./navigationPaths";
import NavigationItem from "./NavigationItem";
import { useAppContext } from "../provider/useAppContext";
import type { NavigationItem as Item } from "../types";

interface Props {
  item: Item;
  parentPath?: string;
  selectedPath?: string | null;
  mini?: boolean;
}

type ActivePathArgs = {
  selectedPath?: string | null;
  navigation?: Item[];
  item: Item;
  pathname: string;
  parentPath: string;
};

function getActivePath({ selectedPath, navigation, item, pathname, parentPath }: ActivePathArgs) {
  if (selectedPath !== undefined) return selectedPath;
  return selectedNavigationPath(navigation ?? [item], pathname, navigation ? "" : parentPath);
}

function useGroupOpenState(isChildActive: boolean, activePath: string | null | undefined) {
  const [open, setOpen] = useState(isChildActive);
  const [previousActivePath, setPreviousActivePath] = useState(activePath);

  if (previousActivePath !== activePath) {
    setPreviousActivePath(activePath);
    if (isChildActive) setOpen(true);
  }

  return [open, setOpen] as const;
}

function isChildPathActive(children: Item[], itemPath: string, activePath: string | null | undefined) {
  return children.length > 0 && leafPaths(children, itemPath).includes(activePath ?? "");
}

function shouldToggleGroup(hasChildren: boolean, isMini: boolean) {
  return hasChildren && !isMini;
}

function isGroupSelected(hasChildren: boolean, isChildActive: boolean, activePath: string | null | undefined, itemPath: string) {
  return hasChildren ? isChildActive : activePath === itemPath;
}

function getGroupHint(item: Item, translate: (key: NonNullable<Item['hintKey']>) => string) {
  return item.hintKey ? translate(item.hintKey) : undefined;
}

function NavigationSection({ title, mini }: { title: string; mini: boolean }) {
  return mini
    ? <Divider component="li" sx={{ my: 1 }} />
    : <ListSubheader disableSticky>{title}</ListSubheader>;
}

type ChildListProps = {
  id: string;
  children: Item[];
  itemPath: string;
  activePath: string | null | undefined;
  mini: boolean;
};

function NavigationChildList({ id, children, itemPath, activePath, mini }: ChildListProps) {
  return (
    <List id={id} sx={{ p: 0, mb: 0.5, pl: mini ? 0 : 2,
      width: "100%", maxWidth: "100%", boxSizing: "border-box" }}>
      {children.map(child => (
        <NavigationGroup key={navigationKey(child, itemPath)} mini={false} selectedPath={activePath ?? null}
          item={child} parentPath={itemPath} />
      ))}
    </List>
  );
}

type GroupItemProps = {
  item: Item;
  title: string;
  itemPath: string;
  badgeDescriptionId: string;
  isMini: boolean;
  hasChildren: boolean;
  isSelected: boolean;
  isToggle: boolean;
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
  hint?: string;
  childrenId: string;
  childList: ReactNode;
};

function NavigationGroupItem({
  item, title, itemPath, badgeDescriptionId, isMini, hasChildren, isSelected,
  isToggle, open, setOpen, childrenId, childList, hint,
}: GroupItemProps) {
  const Badge = item.badge;

  return (
    <>
      <NavigationItem
        title={title}
        icon={item.icon}
        badge={Badge ? <Badge descriptionId={badgeDescriptionId} /> : undefined}
        badgeDescriptionId={Badge ? badgeDescriptionId : undefined}
        hint={hint}
        href={hasChildren ? undefined : itemPath}
        selected={isSelected}
        onClick={isToggle ? () => { setOpen(value => !value); } : undefined}
        expanded={open}
        hasChildren={hasChildren}
        miniPopoverContent={childList}
        mini={isMini}
        controlsId={hasChildren ? childrenId : undefined}
      />
      {isToggle && (
        <Collapse component="li" in={open} timeout="auto" sx={{ listStyle: "none" }}>
          {childList}
        </Collapse>
      )}
    </>
  );
}


export default function NavigationGroup({ item, parentPath = "", selectedPath, mini }: Props) {
  const pathname = usePathname();
  const { drawerOpen = true, navigation } = useAppContext();
  // Titles are resolved here, at render time, so `MenuEntries.tsx` stays a static tree.
  const t = useTranslations("dashboard.menuEntries");

  const isMini = mini ?? !drawerOpen;
  const instanceId = useId();
  const childrenId = `${instanceId}-${navigationKey(item, parentPath)}-children`;
  const badgeDescriptionId = `${instanceId}-count`;
  const itemPath = resolveNavigationPath(item, parentPath);
  const children = item.children ?? [];
  const hasChildren = children.length > 0;
  const activePath = getActivePath({ selectedPath, navigation, item, pathname, parentPath });
  const isChildActive = isChildPathActive(children, itemPath, activePath);
  const [open, setOpen] = useGroupOpenState(isChildActive, activePath);
  const isToggle = shouldToggleGroup(hasChildren, isMini);
  const isSelected = isGroupSelected(hasChildren, isChildActive, activePath, itemPath);

  if (item.kind === "section") {
    return <NavigationSection title={t(item.titleKey)} mini={isMini} />;
  }

  const childList = (
    <NavigationChildList
      id={childrenId}
      children={children}
      itemPath={itemPath}
      activePath={activePath}
      mini={isMini}
    />
  );

  return (
    <NavigationGroupItem
      item={item}
      title={t(item.titleKey)}
      hint={getGroupHint(item, t)}
      itemPath={itemPath}
      badgeDescriptionId={badgeDescriptionId}
      isMini={isMini}
      hasChildren={hasChildren}
      isSelected={isSelected}
      isToggle={isToggle}
      open={open}
      setOpen={setOpen}
      childrenId={childrenId}
      childList={childList}
    />
  );
}
