-- ============================================================================
-- VahanaSetu Sample Seed Data (Clearly marked DEMO / SAMPLE values)
-- Run after 001_initial_schema.sql in your Supabase SQL Editor.
-- ============================================================================

insert into public.auto_stands (code, name_en, name_kn, city, area, latitude, longitude, capacity) values
  ('SMG-AS-01', 'KSRTC Bus Stand Auto Bay', 'ಕೆಎಸ್‌ಆರ್‌ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣ ಆಟೋ ನಿಲ್ದಾಣ', 'Shivamogga', 'Durgigudi', 13.9299, 75.5681, 35),
  ('SMG-AS-02', 'Shivamogga Railway Station Stand', 'ಶಿವಮೊಗ್ಗ ರೈಲು ನಿಲ್ದಾಣ ಆಟೋ ನಿಲ್ದಾಣ', 'Shivamogga', 'Station Road', 13.9384, 75.5736, 28),
  ('SMG-AS-03', 'McGann Hospital Main Gate Stand', 'ಮೆಗ್ಗಾನ್ ಆಸ್ಪತ್ರೆ ಮುಖ್ಯ ದ್ವಾರ', 'Shivamogga', 'Sagar Road', 13.9325, 75.5612, 20),
  ('SMG-AS-04', 'Gopi Circle Central Stand', 'ಗೋಪಿ ವೃತ್ತ ಕೇಂದ್ರ ಆಟೋ ನಿಲ್ದಾಣ', 'Shivamogga', 'Gopi Circle', 13.9261, 75.5653, 18)
on conflict (code) do nothing;

insert into public.fare_mitra_locations (code, name_en, name_kn, location_type, address, city, latitude, longitude, operating_hours, contact_phone, partner_name) values
  ('FM-SMG-01', 'KSRTC Bus Stand Fare Mitra Desk', 'ಕೆಎಸ್‌ಆರ್‌ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣ ಫೇರ್ ಮಿತ್ರ ಕೇಂದ್ರ', 'bus_station', 'Platform 1 Exit, Shivamogga KSRTC Terminal', 'Shivamogga', 13.9301, 75.5685, '06:00 AM - 10:00 PM', '08182-220101', 'Shivamogga Bus Stand Welfare Assoc.'),
  ('FM-SMG-02', 'McGann Hospital OPD Helpdesk', 'ಮೆಗ್ಗಾನ್ ಆಸ್ಪತ್ರೆ ಹೊರರೋಗಿ ಸಹಾಯ ಕೇಂದ್ರ', 'hospital', 'Main OPD Entrance, Sagar Road', 'Shivamogga', 13.9328, 75.5615, '07:00 AM - 08:00 PM', '08182-220102', 'District Hospital Patient Support Volunteers'),
  ('FM-SMG-03', 'Shivamogga Railway Station Gate 1', 'ಶಿವಮೊಗ್ಗ ರೈಲು ನಿಲ್ದಾಣ ದ್ವಾರ ೧', 'railway_station', 'East Exit, Station Road', 'Shivamogga', 13.9386, 75.5738, '05:30 AM - 11:00 PM', '08182-220103', 'Station Auto Stand Committee'),
  ('FM-SMG-04', 'Gopi Circle Janaseva Counter', 'ಗೋಪಿ ವೃತ್ತ ಜನಸೇವಾ ಕೇಂದ್ರ', 'govt_service_centre', 'Near Gopi Circle Complex, B.H. Road', 'Shivamogga', 13.9263, 75.5656, '09:30 AM - 06:00 PM', '08182-220104', 'Citizen Service Centre Partner'),
  ('FM-SMG-05', 'Gandhi Bazaar Cooperative Store', 'ಗಾಂಧಿ ಬಜಾರ್ ಸಹಕಾರಿ ಅಂಗಡಿ', 'local_shop', 'Main Road, Gandhi Bazaar', 'Shivamogga', 13.9222, 75.5702, '08:00 AM - 08:30 PM', '08182-220105', 'Shree Sharada Traders (Volunteer Partner)')
on conflict (code) do nothing;

insert into public.fare_tariffs (
  version_code, city, title, is_sample_demo, minimum_fare, included_distance_km,
  per_km_rate, waiting_charge_per_15min, night_surcharge_percent,
  night_start_hour, night_end_hour, luggage_charge,
  applicable_conditions_en, applicable_conditions_kn, effective_from, status
) values (
  'DEMO-SMG-2026-V1',
  'Shivamogga',
  'SAMPLE / DEMO Tariff — Pending Official District Verification',
  true,
  36.00,
  2.00,
  18.00,
  10.00,
  50.00,
  22,
  5,
  20.00,
  'SAMPLE VALUES ONLY for hackathon demonstration. Replace with the verified official District Transport Authority / RTO notification before any public deployment. Night surcharge applies between 10:00 PM and 5:00 AM. Waiting charges apply after the first 5 minutes.',
  'ಹ್ಯಾಕಥಾನ್ ಪ್ರದರ್ಶನಕ್ಕಾಗಿ ಮಾತ್ರ ಮಾದರಿ ದರಗಳು. ಸಾರ್ವಜನಿಕ ಬಳಕೆಗೆ ಮೊದಲು ಅಧಿಕೃತ ಜಿಲ್ಲಾ ಸಾರಿಗೆ ಪ್ರಾಧಿಕಾರದ / ಆರ್‌ಟಿಒ ಅಧಿಸೂಚನೆಯೊಂದಿಗೆ ಬದಲಿಸಿ. ರಾತ್ರಿ 10:00 ರಿಂದ ಬೆಳಗ್ಗೆ 5:00 ರವರೆಗೆ ರಾತ್ರಿ ಹೆಚ್ಚುವರಿ ಶುಲ್ಕ ಅನ್ವಯಿಸುತ್ತದೆ.',
  '2026-01-01',
  'active'
)
on conflict (version_code) do nothing;
