CREATE TABLE `wishes` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`text` text NOT NULL,
	`created` integer NOT NULL,
	`delete_hash` text NOT NULL,
	`throttle` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `wishes_id_unique` ON `wishes` (`id`);--> statement-breakpoint
CREATE INDEX `wishes_throttle` ON `wishes` (`throttle`,`created`);--> statement-breakpoint
CREATE INDEX `wishes_created` ON `wishes` (`created`);