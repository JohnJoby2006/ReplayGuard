CREATE TABLE `rg_flags` (
	`name` text PRIMARY KEY NOT NULL,
	`value` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rg_issues` (
	`signature` text PRIMARY KEY NOT NULL,
	`state` text NOT NULL,
	`assignee` text NOT NULL,
	`snapshot` text NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rg_links` (
	`digest` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`recipient` text NOT NULL,
	`expires` integer NOT NULL,
	`snapshot` text NOT NULL,
	`title` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rg_members` (
	`email` text PRIMARY KEY NOT NULL,
	`role` text NOT NULL,
	CONSTRAINT "allowed_role" CHECK("rg_members"."role" IN ('Developer','Tester'))
);
--> statement-breakpoint
CREATE TABLE `rg_owner` (
	`slot` integer PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`email` text NOT NULL,
	CONSTRAINT "owner_slot" CHECK("rg_owner"."slot"=1)
);
