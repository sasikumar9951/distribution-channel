CREATE SCHEMA "public";
CREATE TABLE "freight_list" (
	"fromParty" text,
	"toParty" text,
	"items" text,
	"fDate" timestamp,
	"itemsQty" numeric(10, 2),
	"transportName" text,
	"pmt" integer,
	"id" serial PRIMARY KEY,
	"distance" numeric(10, 2)
);
CREATE TABLE "freight_shipment_timeline" (
	"id" serial PRIMARY KEY,
	"shipment_id" integer NOT NULL,
	"status" varchar(32) NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "freight_shipments" (
	"id" serial PRIMARY KEY,
	"freight_ref" text,
	"status" varchar(32) DEFAULT 'PENDING',
	"assigned_carrier_id" integer,
	"estimated_delivery" timestamp,
	"actual_delivery" timestamp,
	"current_location" varchar(512),
	"current_lat" double precision,
	"current_lng" double precision,
	"delivery_notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"freight_id" integer,
	CONSTRAINT "freight_shipments_status_check" CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'ASSIGNED'::character varying, 'IN_TRANSIT'::character varying, 'OUT_FOR_DELIVERY'::character varying, 'DELIVERED'::character varying, 'CANCELLED'::character varying])::text[])))
);
CREATE TABLE "mail_replies" (
	"id" serial PRIMARY KEY,
	"message_id" varchar(255),
	"in_reply_to" varchar(255),
	"from_email" varchar(255),
	"from_name" varchar(255),
	"to_email" varchar(255),
	"subject" varchar(512),
	"body" text,
	"raw" text,
	"received_at" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"quotation_id" integer,
	"status" varchar(32) DEFAULT 'Pending',
	"admin_notes" text,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT "mail_replies_status_check" CHECK (((status)::text = ANY ((ARRAY['Pending'::character varying, 'Active'::character varying, 'Rejected'::character varying, 'Accepted'::character varying, 'Follow-up Needed'::character varying])::text[])))
);
CREATE TABLE "mail_sends" (
	"id" serial PRIMARY KEY,
	"quotation_id" integer,
	"recipient_email" varchar(255) NOT NULL,
	"message_id" varchar(255) CONSTRAINT "mail_sends_message_id_key" UNIQUE,
	"from_email" varchar(255) NOT NULL,
	"subject" varchar(512),
	"status" varchar(32) DEFAULT 'Sent',
	"sent_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT "mail_sends_status_check" CHECK (((status)::text = ANY ((ARRAY['Pending'::character varying, 'Sent'::character varying, 'Failed'::character varying])::text[])))
);
CREATE TABLE "manufacturer_pricing_history" (
	"id" serial PRIMARY KEY,
	"manufacturer_name" varchar(255),
	"manufacturer_location" varchar(255),
	"source_location" varchar(255),
	"destination_location" varchar(255),
	"quoted_price" numeric(10, 2),
	"final_price" numeric(10, 2) NOT NULL,
	"quotation_id" integer,
	"notes" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "manufacturer_products" (
	"id" serial PRIMARY KEY,
	"manufacturer_id" integer NOT NULL,
	"product_id" integer,
	"product_name" varchar(255),
	"can_supply" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "manufacturer_route_history" (
	"id" serial PRIMARY KEY,
	"manufacturer_id" integer NOT NULL,
	"source_city" varchar(100),
	"source_location" varchar(255),
	"destination_city" varchar(100),
	"destination_location" varchar(255),
	"kilometers" numeric(10, 2),
	"quoted_price" numeric(15, 2),
	"final_price" numeric(15, 2),
	"item_description" text,
	"success" boolean DEFAULT true,
	"request_count" integer DEFAULT 1,
	"last_quoted_at" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "manufacturer_route_pricing" (
	"id" serial PRIMARY KEY,
	"manufacturer_name" varchar(255) NOT NULL UNIQUE,
	"manufacturer_location" varchar(255),
	"source_location" varchar(255) NOT NULL UNIQUE,
	"destination_location" varchar(255) NOT NULL UNIQUE,
	"avg_price" numeric(10, 2),
	"min_price" numeric(10, 2),
	"max_price" numeric(10, 2),
	"total_orders" integer DEFAULT 0,
	"last_updated" timestamp DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT "manufacturer_route_pricing_manufacturer_name_source_locatio_key" UNIQUE("manufacturer_name","source_location","destination_location")
);
CREATE TABLE "manufacturer_suggestions_cache" (
	"id" serial PRIMARY KEY,
	"search_query" varchar(255) NOT NULL,
	"destination" varchar(255),
	"state" varchar(100),
	"suggested_manufacturer_ids" text,
	"suggestion_tier" integer,
	"confidence_score" numeric(5, 2),
	"cached_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"expires_at" timestamp
);
CREATE TABLE "manufacturers" (
	"id" serial PRIMARY KEY,
	"name" varchar(255) NOT NULL CONSTRAINT "manufacturers_name_key" UNIQUE,
	"business_type" varchar(100),
	"address" text,
	"city" varchar(100),
	"state" varchar(100),
	"pincode" varchar(10),
	"phone" varchar(20),
	"email" varchar(255),
	"latitude" numeric(10, 8),
	"longitude" numeric(11, 8),
	"rating" numeric(3, 2),
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"google_place_id" varchar(255)
);
CREATE TABLE "party_list" (
	"address" text,
	"bname" text,
	"businesstype" text,
	"local" text,
	"city" text,
	"state" text,
	"pincode" varchar(10),
	"pname" text,
	"contactno" varchar(20),
	"group" text,
	"items" text,
	"msmestatus" text,
	"partytype" text,
	"coords" text,
	"hname" text,
	"desig" text,
	"hNo" varchar(20),
	"email" text,
	"hname2" text,
	"desig2" text,
	"hNo2" varchar(20),
	"email2" text,
	"hname3" text,
	"desig3" text,
	"hNo3" varchar(20),
	"email3" text,
	"hname4" text,
	"desig4" text,
	"hNo4" varchar(20),
	"email4" text,
	"hname5" text,
	"desig5" text,
	"hNo5" varchar(20),
	"email5" text,
	"link" text,
	"country" text,
	"port" text,
	"id" serial PRIMARY KEY
);
CREATE TABLE "plant_list" (
	"name" text,
	"party" text,
	"gstno" varchar(20),
	"landline" varchar(20),
	"location" text,
	"coords" text,
	"address" text,
	"country" text,
	"port" text,
	"Handler Name" text,
	"Handler Designation" text,
	"Handler Mobile" varchar(20),
	"Handler E-Mail" text,
	"id" serial PRIMARY KEY,
	"party_id" integer
);
CREATE TABLE "product_attachments" (
	"id" serial PRIMARY KEY,
	"product_id" integer NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"file_path" varchar(512) NOT NULL,
	"file_type" varchar(50),
	"file_size" integer,
	"uploaded_at" timestamp DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "products" (
	"id" serial PRIMARY KEY,
	"name" varchar(255) NOT NULL,
	"famous_name" varchar(255),
	"grade" varchar(100),
	"status" varchar(20) DEFAULT 'Active',
	"status_from" timestamp,
	"status_to" timestamp,
	"parameters" jsonb DEFAULT '{}',
	"description" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"emoji" varchar(50),
	"tax_details" varchar(50) DEFAULT '+tax',
	"include_in_daily_update" boolean DEFAULT true,
	"price" numeric(10, 2),
	CONSTRAINT "products_status_check" CHECK (((status)::text = ANY ((ARRAY['Active'::character varying, 'Inactive'::character varying])::text[])))
);
CREATE TABLE "quotation_attachments" (
	"id" serial PRIMARY KEY,
	"quotation_id" integer NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"file_path" varchar(512) NOT NULL,
	"file_type" varchar(128),
	"file_size" integer,
	"uploaded_at" timestamp DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "quotation_feedback" (
	"id" serial PRIMARY KEY,
	"quotation_id" integer NOT NULL,
	"recipient_id" integer NOT NULL,
	"feedback_rating" integer,
	"feedback_comment" text,
	"feedback_type" varchar(32),
	"received_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT "quotation_feedback_feedback_rating_check" CHECK (((feedback_rating >= 1) AND (feedback_rating <= 5))),
	CONSTRAINT "quotation_feedback_feedback_type_check" CHECK (((feedback_type)::text = ANY ((ARRAY['Interested'::character varying, 'Not Interested'::character varying, 'Need More Info'::character varying, 'Quote Accepted'::character varying, 'Quote Rejected'::character varying])::text[])))
);
CREATE TABLE "quotation_recipients" (
	"id" serial PRIMARY KEY,
	"quotation_id" integer NOT NULL,
	"recipient_email" varchar(255),
	"recipient_name" varchar(255),
	"status" varchar(32) DEFAULT 'Pending',
	"last_sent_at" timestamp,
	"feedback_token" varchar(255) CONSTRAINT "quotation_recipients_feedback_token_key" UNIQUE,
	"feedback_token_expires" timestamp,
	"feedback_submitted_at" timestamp,
	"recipient_phone" varchar(20),
	CONSTRAINT "check_recipient_email_or_phone" CHECK ((((recipient_email IS NOT NULL) AND (length(TRIM(BOTH FROM recipient_email)) > 0)) OR ((recipient_phone IS NOT NULL) AND (length(TRIM(BOTH FROM recipient_phone)) > 0)))),
	CONSTRAINT "chk_recipient_has_contact" CHECK ((((recipient_email IS NOT NULL) AND (length(TRIM(BOTH FROM recipient_email)) > 0)) OR ((recipient_phone IS NOT NULL) AND (length(TRIM(BOTH FROM recipient_phone)) > 0)))),
	CONSTRAINT "quotation_recipients_status_check" CHECK (((status)::text = ANY ((ARRAY['Pending'::character varying, 'Sent'::character varying, 'Failed'::character varying, 'FeedbackReceived'::character varying])::text[])))
);
CREATE TABLE "quotation_reminders" (
	"id" serial PRIMARY KEY,
	"quotation_id" integer NOT NULL,
	"recipient_id" integer,
	"reminder_type" varchar(32) NOT NULL,
	"recipient_email" varchar(255) NOT NULL,
	"recipient_type" varchar(32) NOT NULL,
	"status" varchar(32) DEFAULT 'Pending',
	"scheduled_for" timestamp NOT NULL,
	"sent_at" timestamp,
	"failure_reason" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT "quotation_reminders_recipient_type_check" CHECK (((recipient_type)::text = ANY ((ARRAY['admin'::character varying, 'client'::character varying])::text[]))),
	CONSTRAINT "quotation_reminders_reminder_type_check" CHECK (((reminder_type)::text = ANY ((ARRAY['pending_quote'::character varying, 'pending_feedback'::character varying, 'follow_up'::character varying])::text[]))),
	CONSTRAINT "quotation_reminders_status_check" CHECK (((status)::text = ANY ((ARRAY['Pending'::character varying, 'Sent'::character varying, 'Failed'::character varying])::text[])))
);
CREATE TABLE "quotation_schedule_jobs" (
	"id" serial PRIMARY KEY,
	"quotation_id" integer NOT NULL,
	"job_id" varchar(255),
	"schedule_type" varchar(32) NOT NULL,
	"schedule_cron" varchar(128),
	"next_run" timestamp,
	"last_run" timestamp,
	"status" varchar(32) DEFAULT 'Active',
	"failure_count" integer DEFAULT 0,
	"last_error" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT "quotation_schedule_jobs_schedule_type_check" CHECK (((schedule_type)::text = ANY ((ARRAY['once'::character varying, 'weekly'::character varying, 'monthly'::character varying, 'custom'::character varying])::text[]))),
	CONSTRAINT "quotation_schedule_jobs_status_check" CHECK (((status)::text = ANY ((ARRAY['Active'::character varying, 'Paused'::character varying, 'Completed'::character varying, 'Failed'::character varying])::text[])))
);
CREATE TABLE "quotation_whatsapp_sends" (
	"id" serial PRIMARY KEY,
	"quotation_id" integer NOT NULL,
	"recipient_phone" varchar(20) NOT NULL,
	"recipient_name" varchar(255),
	"twilio_message_sid" varchar(255),
	"status" varchar(32) DEFAULT 'Pending',
	"sent_at" timestamp,
	"delivery_status_updated_at" timestamp,
	"error_message" text,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT "quotation_whatsapp_sends_status_check" CHECK (((status)::text = ANY ((ARRAY['Pending'::character varying, 'Queued'::character varying, 'Sent'::character varying, 'Delivered'::character varying, 'Failed'::character varying, 'Undelivered'::character varying])::text[])))
);
CREATE TABLE "quotations" (
	"id" serial PRIMARY KEY,
	"subject" varchar(512) NOT NULL,
	"body" text,
	"from_email" varchar(255) NOT NULL,
	"status" varchar(32) DEFAULT 'Draft',
	"schedule_type" varchar(32) DEFAULT 'none',
	"schedule_cron" varchar(128),
	"next_run" timestamp,
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"updated_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"origin" varchar(255),
	"destination" varchar(255),
	"vehicle" varchar(255),
	"price" numeric(12, 2),
	"distance" numeric(10, 2),
	"pdf_s3_key" varchar(512),
	"sent_at" timestamp,
	"product_id" integer,
	CONSTRAINT "quotations_schedule_type_check" CHECK (((schedule_type)::text = ANY ((ARRAY['none'::character varying, 'once'::character varying, 'weekly'::character varying, 'monthly'::character varying, 'custom'::character varying])::text[]))),
	CONSTRAINT "quotations_status_check" CHECK (((status)::text = ANY ((ARRAY['Draft'::character varying, 'Sent'::character varying, 'Scheduled'::character varying, 'Cancelled'::character varying])::text[])))
);
CREATE TABLE "saved_routes" (
	"id" serial PRIMARY KEY,
	"origin" varchar(255) NOT NULL,
	"destination" varchar(255) NOT NULL,
	"waypoints" text,
	"distance" varchar(50),
	"duration" varchar(50),
	"cost" varchar(50),
	"created_at" timestamp DEFAULT CURRENT_TIMESTAMP,
	"is_public" boolean DEFAULT false,
	"owner_id" integer,
	"share_token" text
);
CREATE TABLE "transport_list" (
	"tname" text,
	"tnickname" text,
	"address" text,
	"coords" text,
	"city" text,
	"state" text,
	"local" text,
	"pincode" varchar(10),
	"link" text,
	"desig" text,
	"hname" text,
	"mobile" varchar(20),
	"mobile2" varchar(20),
	"landline" varchar(20),
	"email" text,
	"msmestatus" text,
	"lorrytype" text,
	"loadings" text,
	"destinations" text,
	"comments" text,
	"id" serial PRIMARY KEY
);
CREATE TABLE "users" (
	"id" serial PRIMARY KEY,
	"email" varchar(255) NOT NULL CONSTRAINT "users_email_key" UNIQUE,
	"password" varchar(255) NOT NULL,
	"name" varchar(100)
);
CREATE UNIQUE INDEX "freight_list_pkey" ON "freight_list" ("id");
CREATE INDEX "idx_freight_list_id" ON "freight_list" ("id");
CREATE UNIQUE INDEX "freight_shipment_timeline_pkey" ON "freight_shipment_timeline" ("id");
CREATE INDEX "idx_shipment_timeline_shipment_id" ON "freight_shipment_timeline" ("shipment_id");
CREATE UNIQUE INDEX "freight_shipments_pkey" ON "freight_shipments" ("id");
CREATE INDEX "idx_freight_shipments_freight_id" ON "freight_shipments" ("freight_id");
CREATE INDEX "idx_freight_shipments_freight_ref" ON "freight_shipments" ("freight_ref");
CREATE INDEX "idx_freight_shipments_status" ON "freight_shipments" ("status");
CREATE INDEX "idx_mail_replies_in_reply_to" ON "mail_replies" ("in_reply_to");
CREATE INDEX "idx_mail_replies_quotation_id" ON "mail_replies" ("quotation_id");
CREATE INDEX "idx_mail_replies_status" ON "mail_replies" ("status");
CREATE UNIQUE INDEX "mail_replies_pkey" ON "mail_replies" ("id");
CREATE INDEX "idx_mail_sends_message_id" ON "mail_sends" ("message_id");
CREATE INDEX "idx_mail_sends_quotation_id" ON "mail_sends" ("quotation_id");
CREATE INDEX "idx_mail_sends_recipient_email" ON "mail_sends" ("recipient_email");
CREATE INDEX "idx_mail_sends_sent_at" ON "mail_sends" ("sent_at");
CREATE UNIQUE INDEX "mail_sends_message_id_key" ON "mail_sends" ("message_id");
CREATE UNIQUE INDEX "mail_sends_pkey" ON "mail_sends" ("id");
CREATE INDEX "idx_manufacturer_pricing_manufacturer" ON "manufacturer_pricing_history" ("manufacturer_name");
CREATE INDEX "idx_manufacturer_pricing_route" ON "manufacturer_pricing_history" ("source_location","destination_location");
CREATE UNIQUE INDEX "manufacturer_pricing_history_pkey" ON "manufacturer_pricing_history" ("id");
CREATE INDEX "idx_manufacturer_products_manufacturer_id" ON "manufacturer_products" ("manufacturer_id");
CREATE INDEX "idx_manufacturer_products_product_id" ON "manufacturer_products" ("product_id");
CREATE UNIQUE INDEX "manufacturer_products_pkey" ON "manufacturer_products" ("id");
CREATE INDEX "idx_route_history_city_pair" ON "manufacturer_route_history" ("source_city","destination_city");
CREATE INDEX "idx_route_history_manufacturer" ON "manufacturer_route_history" ("manufacturer_id");
CREATE INDEX "idx_route_history_route" ON "manufacturer_route_history" ("source_location","destination_location");
CREATE UNIQUE INDEX "manufacturer_route_history_pkey" ON "manufacturer_route_history" ("id");
CREATE INDEX "idx_manufacturer_route_pricing_manufacturer" ON "manufacturer_route_pricing" ("manufacturer_name");
CREATE UNIQUE INDEX "manufacturer_route_pricing_manufacturer_name_source_locatio_key" ON "manufacturer_route_pricing" ("manufacturer_name","source_location","destination_location");
CREATE UNIQUE INDEX "manufacturer_route_pricing_pkey" ON "manufacturer_route_pricing" ("id");
CREATE INDEX "idx_suggestions_cache_expires" ON "manufacturer_suggestions_cache" ("expires_at");
CREATE INDEX "idx_suggestions_cache_query" ON "manufacturer_suggestions_cache" ("search_query","destination");
CREATE UNIQUE INDEX "manufacturer_suggestions_cache_pkey" ON "manufacturer_suggestions_cache" ("id");
CREATE INDEX "idx_manufacturers_active" ON "manufacturers" ("is_active");
CREATE INDEX "idx_manufacturers_city_state" ON "manufacturers" ("city","state");
CREATE INDEX "idx_manufacturers_location" ON "manufacturers" ("latitude","longitude");
CREATE INDEX "idx_manufacturers_name" ON "manufacturers" ("name");
CREATE UNIQUE INDEX "manufacturers_name_key" ON "manufacturers" ("name");
CREATE UNIQUE INDEX "manufacturers_pkey" ON "manufacturers" ("id");
CREATE UNIQUE INDEX "party_list_pkey" ON "party_list" ("id");
CREATE INDEX "idx_plant_list_coords" ON "plant_list" ("coords");
CREATE INDEX "idx_plant_party_id" ON "plant_list" ("party_id");
CREATE UNIQUE INDEX "plant_list_pkey" ON "plant_list" ("id");
CREATE INDEX "idx_product_attachments_product_id" ON "product_attachments" ("product_id");
CREATE UNIQUE INDEX "product_attachments_pkey" ON "product_attachments" ("id");
CREATE INDEX "idx_products_daily_update" ON "products" ("include_in_daily_update");
CREATE INDEX "idx_products_price" ON "products" ("price");
CREATE INDEX "idx_products_status" ON "products" ("status");
CREATE INDEX "idx_products_status_dates" ON "products" ("status_from","status_to");
CREATE UNIQUE INDEX "products_pkey" ON "products" ("id");
CREATE UNIQUE INDEX "quotation_attachments_pkey" ON "quotation_attachments" ("id");
CREATE INDEX "idx_quotation_feedback_quotation_id" ON "quotation_feedback" ("quotation_id");
CREATE UNIQUE INDEX "quotation_feedback_pkey" ON "quotation_feedback" ("id");
CREATE INDEX "idx_quotation_recipients_email_phone" ON "quotation_recipients" ("quotation_id","COALESCE(recipient_email, ''::character varying)","COALESCE(recipient_phone, ''::character varying)");
CREATE INDEX "idx_quotation_recipients_feedback_submitted" ON "quotation_recipients" ("feedback_submitted_at");
CREATE INDEX "idx_quotation_recipients_feedback_token" ON "quotation_recipients" ("feedback_token");
CREATE INDEX "idx_quotation_recipients_phone" ON "quotation_recipients" ("quotation_id","recipient_phone");
CREATE INDEX "idx_quotation_recipients_token_expires" ON "quotation_recipients" ("feedback_token_expires");
CREATE UNIQUE INDEX "quotation_recipients_feedback_token_key" ON "quotation_recipients" ("feedback_token");
CREATE UNIQUE INDEX "quotation_recipients_pkey" ON "quotation_recipients" ("id");
CREATE INDEX "idx_quotation_reminders_quotation_id" ON "quotation_reminders" ("quotation_id");
CREATE UNIQUE INDEX "quotation_reminders_pkey" ON "quotation_reminders" ("id");
CREATE INDEX "idx_quotation_schedule_jobs_quotation_id" ON "quotation_schedule_jobs" ("quotation_id");
CREATE UNIQUE INDEX "quotation_schedule_jobs_pkey" ON "quotation_schedule_jobs" ("id");
CREATE UNIQUE INDEX "quotation_whatsapp_sends_pkey" ON "quotation_whatsapp_sends" ("id");
CREATE INDEX "idx_quotations_origin_destination" ON "quotations" ("origin","destination");
CREATE INDEX "idx_quotations_product_id" ON "quotations" ("product_id");
CREATE INDEX "idx_quotations_status" ON "quotations" ("status");
CREATE UNIQUE INDEX "quotations_pkey" ON "quotations" ("id");
CREATE INDEX "idx_saved_routes_share_token" ON "saved_routes" ("share_token");
CREATE UNIQUE INDEX "saved_routes_pkey" ON "saved_routes" ("id");
CREATE INDEX "idx_transport_list_coords" ON "transport_list" ("coords");
CREATE INDEX "idx_transport_list_id" ON "transport_list" ("id");
CREATE UNIQUE INDEX "transport_list_pkey" ON "transport_list" ("id");
CREATE UNIQUE INDEX "users_email_key" ON "users" ("email");
CREATE UNIQUE INDEX "users_pkey" ON "users" ("id");
ALTER TABLE "mail_replies" ADD CONSTRAINT "mail_replies_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE SET NULL;
ALTER TABLE "mail_sends" ADD CONSTRAINT "mail_sends_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE CASCADE;
ALTER TABLE "manufacturer_products" ADD CONSTRAINT "manufacturer_products_manufacturer_id_fkey" FOREIGN KEY ("manufacturer_id") REFERENCES "manufacturers"("id") ON DELETE CASCADE;
ALTER TABLE "manufacturer_products" ADD CONSTRAINT "manufacturer_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL;
ALTER TABLE "manufacturer_route_history" ADD CONSTRAINT "manufacturer_route_history_manufacturer_id_fkey" FOREIGN KEY ("manufacturer_id") REFERENCES "manufacturers"("id") ON DELETE CASCADE;
ALTER TABLE "plant_list" ADD CONSTRAINT "fk_plant_party" FOREIGN KEY ("party_id") REFERENCES "party_list"("id") ON DELETE SET NULL;
ALTER TABLE "product_attachments" ADD CONSTRAINT "product_attachments_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;
ALTER TABLE "quotation_attachments" ADD CONSTRAINT "quotation_attachments_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE CASCADE;
ALTER TABLE "quotation_feedback" ADD CONSTRAINT "quotation_feedback_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE CASCADE;
ALTER TABLE "quotation_feedback" ADD CONSTRAINT "quotation_feedback_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "quotation_recipients"("id") ON DELETE CASCADE;
ALTER TABLE "quotation_recipients" ADD CONSTRAINT "quotation_recipients_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE CASCADE;
ALTER TABLE "quotation_reminders" ADD CONSTRAINT "quotation_reminders_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE CASCADE;
ALTER TABLE "quotation_reminders" ADD CONSTRAINT "quotation_reminders_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "quotation_recipients"("id") ON DELETE SET NULL;
ALTER TABLE "quotation_schedule_jobs" ADD CONSTRAINT "quotation_schedule_jobs_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE CASCADE;
ALTER TABLE "quotation_whatsapp_sends" ADD CONSTRAINT "quotation_whatsapp_sends_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE CASCADE;
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL;