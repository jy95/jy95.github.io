import { useId, useState } from "react";

import Box from "@mui/material/Box";
import ClickAwayListener from "@mui/material/ClickAwayListener";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Paper from "@mui/material/Paper";
import Popper from "@mui/material/Popper";
import Typography from "@mui/material/Typography";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

import { Link } from "@/i18n/routing";
import { useAppContext } from "../provider/useAppContext";
import { MINI_DRAWER_WIDTH } from "../drawerConstants";
import { navigationListItemButtonSx } from "./navigationStyles";

import type { ReactNode } from "react";
import type { Href } from "@/i18n/routing";

export type NavItemProps = {
  title: string;
  mini?: boolean;
  controlsId?: string;
  badgeDescriptionId?: string;
  icon?: ReactNode;
  badge?: ReactNode;
  hint?: string;
  href?: string;
  selected: boolean;
  onClick?: () => void;
  hasChildren?: boolean;
  expanded?: boolean;
  miniPopoverContent?: ReactNode;
};

const buttonSx = {
  ...navigationListItemButtonSx,
  position: "relative",
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  px: 1.4,
  py: 1,
} as const;

const miniIconSx = { position: "absolute", left: "50%", top: "calc(50% - 6px)", transform: "translate(-50%, -50%)" } as const;
const miniCaptionSx = {
  position: "absolute", bottom: -18, left: "50%", transform: "translateX(-50%)",
  fontSize: 10, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
  maxWidth: MINI_DRAWER_WIDTH - 28,
} as const;

type ItemContentProps = Pick<NavItemProps, "title" | "icon" | "badge" | "hint" | "hasChildren" | "expanded"> & {
  isMini: boolean;
  hintId: string;
};

function NavigationItemIcon({
  title, icon, badge, isMini,
}: Pick<ItemContentProps, "title" | "icon" | "badge" | "isMini">) {
  return (
    <Box sx={isMini ? miniIconSx : { flexShrink: 0 }}>
      <ListItemIcon sx={{ justifyContent: "center", minWidth: 34 }}>
        <Box component="span" aria-hidden="true">{icon}</Box>
        {isMini && badge && <Box sx={{ position: "absolute", top: -5, right: -8 }}>{badge}</Box>}
      </ListItemIcon>
      {isMini && <Typography variant="caption" sx={miniCaptionSx}>{title}</Typography>}
    </Box>
  );
}

function NavigationItemLabel({
  title, hint, badge, hintId,
}: Pick<ItemContentProps, "title" | "hint" | "badge" | "hintId">) {
  return (
    <>
      <ListItemText primary={title} secondary={hint} sx={{ ml: 1.2, minWidth: 0 }}
        slotProps={{
          primary: { sx: { whiteSpace: "normal", overflowWrap: "anywhere" } },
          secondary: { id: hintId, sx: { whiteSpace: "normal", overflowWrap: "anywhere", fontSize: 12 } },
        }} />
      {badge && <Box component="span" sx={{ display: "inline-flex", flexShrink: 0 }}>{badge}</Box>}
    </>
  );
}

function NavigationExpandIcon({
  hasChildren, expanded, isMini,
}: Pick<ItemContentProps, "hasChildren" | "expanded" | "isMini">) {
  if (!hasChildren) return null;

  return (
    <ExpandMoreIcon aria-hidden="true" sx={{
      flexShrink: 0,
      transform: `rotate(${expanded && !isMini ? 0 : -90}deg)`,
      ...(isMini ? { position: "absolute", top: 14, right: 2, fontSize: 18 } : { ml: 0.5 }),
    }} />
  );
}

function NavigationItemContent(props: ItemContentProps) {
  return (
    <>
      <NavigationItemIcon {...props} />
      {!props.isMini && <NavigationItemLabel {...props} />}
      <NavigationExpandIcon {...props} />
    </>
  );
}

type ItemControlProps = {
  href?: string;
  title: string;
  selected: boolean;
  describedBy?: string;
  isMini: boolean;
  hasChildren: boolean;
  hasPopup: boolean;
  popupOpen: boolean;
  expanded: boolean;
  controlsId?: string;
  onClick?: () => void;
  openPopup: () => void;
  setAnchor: (element: HTMLElement | null) => void;
  children: ReactNode;
};

function NavigationItemControl({
  href, title, selected, describedBy, isMini, hasChildren, hasPopup, popupOpen, expanded,
  controlsId, onClick, openPopup, setAnchor, children,
}: ItemControlProps) {
  const common = {
    "aria-label": title,
    "aria-describedby": describedBy,
    selected,
    sx: { ...buttonSx, minHeight: isMini ? 60 : 48 },
  };

  if (href) {
    return (
      <ListItemButton component={Link} href={href as Href} aria-current={selected ? "page" : undefined} {...common}>
        {children}
      </ListItemButton>
    );
  }

  return (
    <ListItemButton
      component="button"
      type="button"
      ref={setAnchor}
      aria-expanded={hasChildren ? (isMini ? popupOpen : expanded) : undefined}
      aria-controls={hasChildren ? controlsId : undefined}
      onClick={hasPopup ? openPopup : onClick}
      {...common}
    >
      {children}
    </ListItemButton>
  );
}

type MiniPopoverProps = {
  open: boolean;
  anchor: HTMLElement | null;
  title: string;
  content?: ReactNode;
  close: () => void;
};

function MiniNavigationPopover({ open, anchor, title, content, close }: MiniPopoverProps) {
  return (
    <Popper keepMounted open={open} anchorEl={anchor} placement="right-start"
      sx={{ zIndex: theme => theme.zIndex.drawer + 2, pl: 0.75 }}>
      <Paper component="nav" aria-label={title} elevation={1}
        sx={{ py: 0.5, width: 300, maxWidth: "85vw", boxSizing: "border-box",
          maxHeight: "80vh", overflowX: "hidden", overflowY: "auto" }}
        onClick={event => event.target instanceof Element && event.target.closest("a") && close()}>
        {content}
      </Paper>
    </Popper>
  );
}

export default function NavigationItem(props: NavItemProps) {
  const { title, icon, badge, hint, href, selected, hasChildren = false, expanded = false } = props;
  const { drawerOpen = true } = useAppContext();
  const isMini = props.mini ?? !drawerOpen;
  const hintId = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);

  const hasPopup = isMini && hasChildren && Boolean(props.miniPopoverContent);
  const popupOpen = hasPopup && open;
  const describedBy = [!isMini && hint ? hintId : undefined, props.badgeDescriptionId].filter(Boolean).join(" ") || undefined;

  const content = (
    <NavigationItemContent
      title={title}
      icon={icon}
      badge={badge}
      hint={hint}
      hasChildren={hasChildren}
      expanded={expanded}
      isMini={isMini}
      hintId={hintId}
    />
  );

  return (
    <ClickAwayListener onClickAway={() => { setOpen(false); }}>
      <ListItem
        sx={{ py: 0, px: 1, width: "100%", maxWidth: "100%", boxSizing: "border-box", overflow: "visible" }}
        onMouseEnter={() => hasPopup && setOpen(true)}
        onMouseLeave={() => { setOpen(false); }}
        onKeyDown={event => event.key === "Escape" && setOpen(false)}
      >
        <NavigationItemControl
          href={href}
          title={title}
          selected={selected}
          describedBy={describedBy}
          isMini={isMini}
          hasChildren={hasChildren}
          hasPopup={hasPopup}
          popupOpen={popupOpen}
          expanded={expanded}
          controlsId={props.controlsId}
          onClick={props.onClick}
          openPopup={() => { setOpen(true); }}
          setAnchor={setAnchor}
        >
          {content}
        </NavigationItemControl>
        {hasPopup && (
          <MiniNavigationPopover
            open={popupOpen}
            anchor={anchor}
            title={title}
            content={props.miniPopoverContent}
            close={() => { setOpen(false); }}
          />
        )}
      </ListItem>
    </ClickAwayListener>
  );
}
