"use client";
import React, { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSidebar } from "../context/SidebarContext";
import {
  ChevronDownIcon,
  GridIcon,
  HorizontaLDots,
  PageIcon,
  PlugInIcon,
  TableIcon,
  TaskIcon,
  UserCircleIcon,
  DocsIcon,
  MailIcon,
  BoxIconLine,
} from "../icons/index";

type NavItem = {
  name: string;
  icon: React.ReactNode;
  path?: string;
  subItems?: { name: string; path: string; pro?: boolean; new?: boolean }[];
};

const navItems: NavItem[] = [
  {
    icon: <GridIcon />,
    name: "Analytics Dashboard",
    path: "/",
  },
  {
    icon: <PlugInIcon />,
    name: "Route Planning",
    subItems: [
      { name: "Plan Route", path: "/route-planning", pro: false },
      { name: "Sea Route Comparison", path: "/route-planning/sea-compare", pro: false, new: true },
    ],
  },
  {
    icon: <HorizontaLDots />,
    name: "Overseas Module",
    path: "/overseas-module",
  },
  {
    icon: <PageIcon />,
    name: "Unit Management",
    subItems: [
      { name: "View Units", path: "/unit-management/view-unit", pro: false },
      { name: "Add Unit", path: "/unit-management/add-unit", pro: false },
    ],
  },
  {
    icon: <BoxIconLine />,
    name: "Freight Management",
    subItems: [
      { name: "View Freight", path: "/freight-management/view-freight", pro: false },
      { name: "Add Freight", path: "/freight-management/add-freight", pro: false },
    ],
  },
  {
    icon: <TaskIcon />,
    name: "Transport Management",
    subItems: [
      { name: "View Transport", path: "/transport-management/view-transport", pro: false },
      { name: "Add Transport", path: "/transport-management/add-transport", pro: false },
      { name: "Search Transport", path: "/transport-management/search", pro: false, new: true },
    ],
  },
  {
    icon: <UserCircleIcon />,
    name: "Main Party Management",
    subItems: [
      { name: "View Main Parties", path: "/main-party-management/view-party", pro: false },
      { name: "Add Main Party", path: "/main-party-management/add-party", pro: false },
    ],
  },
  {
    icon: <DocsIcon />,
    name: "Quotation & Email",
    path: "/quotation",
  },
  {
    icon: <MailIcon />,
    name: "Mail Monitoring",
    path: "/mail-monitoring",
  },
  {
    icon: <TableIcon />,
    name: "Master Database",
    path: "/master-database",
  },
  {
    icon: <GridIcon />,
    name: "Global Settings",
    path: "/global-settings",
  },
];

const othersItems: NavItem[] = [];

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const pathname = usePathname();

  const renderSubItem = (subItem: any) => {
    const isSubActive = isActive(subItem.path);
    const badgeClass = isSubActive ? "menu-dropdown-badge-active" : "menu-dropdown-badge-inactive";

    return (
      <li key={subItem.name}>
        <Link
          href={subItem.path}
          className={`menu-dropdown-item ${isSubActive ? "menu-dropdown-item-active" : "menu-dropdown-item-inactive"}`}
        >
          {subItem.name}
          <span className="flex items-center gap-1 ml-auto">
            {subItem.new && <span className={`ml-auto menu-dropdown-badge ${badgeClass}`}>new</span>}
            {subItem.pro && <span className={`ml-auto menu-dropdown-badge ${badgeClass}`}>pro</span>}
          </span>
        </Link>
      </li>
    );
  };

  const renderMenuItem = (nav: NavItem, index: number, menuType: "main" | "others") => {
    const isSubmenuOpen = openSubmenu?.type === menuType && openSubmenu?.index === index;
    const menuKey = `${menuType}-${index}`;
    const isSideExpanded = isExpanded || isHovered || isMobileOpen;

    const navIcon = (
      <span className={isSubmenuOpen || isActive(nav.path || "") ? "menu-item-icon-active" : "menu-item-icon-inactive"}>
        {nav.icon}
      </span>
    );

    const navText = isSideExpanded && <span className="menu-item-text">{nav.name}</span>;

    if (!nav.subItems && nav.path) {
      return (
        <li key={nav.name}>
          <Link
            href={nav.path}
            className={`menu-item group ${isActive(nav.path) ? "menu-item-active" : "menu-item-inactive"}`}
          >
            {navIcon}
            {navText}
          </Link>
        </li>
      );
    }

    return (
      <li key={nav.name}>
        <button
          onClick={() => handleSubmenuToggle(index, menuType)}
          className={`menu-item group cursor-pointer ${isSubmenuOpen ? "menu-item-active" : "menu-item-inactive"} ${!isExpanded && !isHovered ? "lg:justify-center" : "lg:justify-start"}`}
        >
          {navIcon}
          {navText}
          {isSideExpanded && (
            <ChevronDownIcon className={`ml-auto w-5 h-5 transition-transform duration-200 ${isSubmenuOpen ? "rotate-180 text-brand-500" : ""}`} />
          )}
        </button>
        {isSideExpanded && nav.subItems && (
          <div
            ref={(el) => { subMenuRefs.current[menuKey] = el; }}
            className="overflow-hidden transition-all duration-300"
            style={{ height: isSubmenuOpen ? `${subMenuHeight[menuKey] || 0}px` : "0px" }}
          >
            <ul className="mt-2 space-y-1 ml-9">
              {nav.subItems.map(renderSubItem)}
            </ul>
          </div>
        )}
      </li>
    );
  };

  const renderMenuItems = (navItems: NavItem[], menuType: "main" | "others") => (
    <ul className="flex flex-col gap-4">
      {navItems.map((nav, index) => renderMenuItem(nav, index, menuType))}
    </ul>
  );

  const [openSubmenu, setOpenSubmenu] = useState<{
    type: "main" | "others";
    index: number;
  } | null>(null);
  const [subMenuHeight, setSubMenuHeight] = useState<Record<string, number>>(
    {}
  );
  const subMenuRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const isActive = useCallback((path: string) => path === pathname, [pathname]);

  useEffect(() => {
    let submenuMatched = false;
    const checkMenus = (items: NavItem[], type: "main" | "others") => {
      for (let index = 0; index < items.length; index++) {
        const nav = items[index];
        if (!nav.subItems) continue;
        for (const subItem of nav.subItems) {
          if (isActive(subItem.path)) {
            setOpenSubmenu({ type, index });
            submenuMatched = true;
          }
        }
      }
    };

    checkMenus(navItems, "main");
    checkMenus(othersItems, "others");

    if (!submenuMatched) {
      setOpenSubmenu(null);
    }
  }, [pathname, isActive]);

  useEffect(() => {
    if (openSubmenu !== null) {
      const key = `${openSubmenu.type}-${openSubmenu.index}`;
      if (subMenuRefs.current[key]) {
        setSubMenuHeight((prevHeights) => ({
          ...prevHeights,
          [key]: subMenuRefs.current[key]?.scrollHeight || 0,
        }));
      }
    }
  }, [openSubmenu]);

  const handleSubmenuToggle = (index: number, menuType: "main" | "others") => {
    setOpenSubmenu((prevOpenSubmenu) => {
      if (
        prevOpenSubmenu?.type === menuType &&
        prevOpenSubmenu?.index === index
      ) {
        return null;
      }
      return { type: menuType, index };
    });
  };

  return (
    <aside
      className={`fixed top-14 lg:top-0 flex flex-col px-5 left-0 bg-white dark:bg-gray-900 dark:border-gray-800 text-gray-900 h-[calc(100vh-56px)] lg:h-screen transition-all duration-300 ease-in-out z-50 border-r border-gray-200 ${isExpanded || isMobileOpen || isHovered ? "w-[290px]" : "w-[90px]"
        } ${isMobileOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`py-8 items-center hidden lg:flex ${!isExpanded && !isHovered ? "lg:justify-center" : "justify-start"
          }`}
      >
        <Link href="/">
          {isExpanded || isHovered || isMobileOpen ? (
            <Image
              src="/images/logo/radha-govind-logo-full.png"
              alt="Radha Govind Extractions"
              width={250}
              height={50}
              className="dark:invert"
            />
          ) : (
            <Image
              src="/images/logo/radha-govind-logo-icon.png"
              alt="RG"
              width={40}
              height={40}
              className="dark:invert"
            />
          )}
        </Link>
      </div>
      <div className="flex flex-col overflow-y-auto duration-300 ease-linear no-scrollbar">
        <nav className="mb-6">
          <div className="flex flex-col gap-4">
            <div>
              <h2
                className={`mb-4 text-xs uppercase flex leading-5 text-gray-400 ${!isExpanded && !isHovered
                  ? "lg:justify-center"
                  : "justify-start"
                  }`}
              >
                {isExpanded || isHovered || isMobileOpen ? (
                  "Menu"
                ) : (
                  <HorizontaLDots />
                )}
              </h2>
              {renderMenuItems(navItems, "main")}
            </div>
          </div>
        </nav>
      </div>
    </aside>
  );
};

export default AppSidebar;