CREATE TABLE `trials` (
	`trial` text PRIMARY KEY NOT NULL,
	`visitor` text NOT NULL,
	`day` integer NOT NULL,
	`scope` text NOT NULL,
	`rev` integer NOT NULL,
	`mode` text NOT NULL,
	`guess` integer NOT NULL,
	`verdict` text NOT NULL,
	`changed` integer NOT NULL,
	`made` integer NOT NULL,
	`copied` integer NOT NULL,
	`opened` integer NOT NULL,
	`art` text NOT NULL,
	`words` text NOT NULL,
	`intent` text NOT NULL,
	`reason` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `by_scope_day` ON `trials` (`scope`,`day`);--> statement-breakpoint
CREATE INDEX `by_day` ON `trials` (`day`);