import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../models/job.dart';
import '../models/user.dart';
import '../models/conversation.dart';
import '../models/gig_seeker.dart';
import '../models/gig_poster.dart';

class ApiService {
  static String? _baseUrl;
  static String? _authToken;

  static String get baseUrl {
    if (_baseUrl == null) {
      const envUrl = String.fromEnvironment('API_URL', defaultValue: '');
      _baseUrl = envUrl.isNotEmpty ? envUrl : '';
    }
    return _baseUrl!;
  }

  static void setBaseUrl(String url) {
    _baseUrl = url;
  }

  static void setAuthToken(String? token) {
    _authToken = token;
  }

  static Map<String, String> get _headers {
    final headers = {
      'Content-Type': 'application/json',
    };
    if (_authToken != null) {
      headers['Authorization'] = 'Bearer $_authToken';
    }
    return headers;
  }

  static Future<List<Job>> getJobs() async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl/api/jobs'),
        headers: _headers,
      );
      if (response.statusCode == 200) {
        final List<dynamic> data = json.decode(response.body);
        return data.map((json) => Job.fromJson(json)).toList();
      }
      throw Exception('Failed to load jobs: ${response.statusCode}');
    } catch (e) {
      throw Exception('Failed to connect: $e');
    }
  }

  static Future<Job?> getJob(String id) async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl/api/jobs/$id'),
        headers: _headers,
      );
      if (response.statusCode == 200) {
        return Job.fromJson(json.decode(response.body));
      }
      if (response.statusCode == 404) return null;
      throw Exception('Failed to load job: ${response.statusCode}');
    } catch (e) {
      throw Exception('Failed to connect: $e');
    }
  }

  static Future<User?> getCurrentUser() async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl/api/auth/user'),
        headers: _headers,
      );
      if (response.statusCode == 200) {
        return User.fromJson(json.decode(response.body));
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  static Future<List<Conversation>> getConversations() async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl/api/conversations'),
        headers: _headers,
      );
      if (response.statusCode == 200) {
        final List<dynamic> data = json.decode(response.body);
        return data.map((json) => Conversation.fromJson(json)).toList();
      }
      throw Exception('Failed to load conversations: ${response.statusCode}');
    } catch (e) {
      throw Exception('Failed to connect: $e');
    }
  }

  static Future<Conversation> createConversation({
    required String jobId,
    required String posterId,
    required String posterName,
    String? seekerEmail,
    String? seekerName,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/api/conversations'),
        headers: _headers,
        body: json.encode({
          'jobId': jobId,
          'posterId': posterId,
          'posterName': posterName,
          if (seekerEmail != null) 'seekerEmail': seekerEmail,
          if (seekerName != null) 'seekerName': seekerName,
        }),
      );
      if (response.statusCode == 200 || response.statusCode == 201) {
        return Conversation.fromJson(json.decode(response.body));
      }
      final error = json.decode(response.body);
      throw Exception(error['error'] ?? 'Failed to create conversation');
    } catch (e) {
      throw Exception('Failed to create conversation: $e');
    }
  }

  static Future<List<Message>> getMessages(String conversationId) async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl/api/conversations/$conversationId/messages'),
        headers: _headers,
      );
      if (response.statusCode == 200) {
        final List<dynamic> data = json.decode(response.body);
        return data.map((json) => Message.fromJson(json)).toList();
      }
      throw Exception('Failed to load messages: ${response.statusCode}');
    } catch (e) {
      throw Exception('Failed to connect: $e');
    }
  }

  static Future<Message> sendMessage({
    required String conversationId,
    required String content,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/api/conversations/$conversationId/messages'),
        headers: _headers,
        body: json.encode({'content': content}),
      );
      if (response.statusCode == 200 || response.statusCode == 201) {
        return Message.fromJson(json.decode(response.body));
      }
      throw Exception('Failed to send message: ${response.statusCode}');
    } catch (e) {
      throw Exception('Failed to send message: $e');
    }
  }

  static Future<GigSeeker?> getGigSeekerProfile() async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl/api/gig-seeker/profile'),
        headers: _headers,
      );
      if (response.statusCode == 200) {
        return GigSeeker.fromJson(json.decode(response.body));
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  static Future<GigPoster?> getGigPosterProfile() async {
    try {
      final response = await http.get(
        Uri.parse('$baseUrl/api/gig-poster/profile'),
        headers: _headers,
      );
      if (response.statusCode == 200) {
        return GigPoster.fromJson(json.decode(response.body));
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  static Future<void> submitApplication({
    required String jobId,
    required String fullName,
    required String email,
    required String phone,
    required String location,
    String? coverLetter,
    String? idDocumentUrl,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/api/applications'),
        headers: _headers,
        body: json.encode({
          'jobId': jobId,
          'fullName': fullName,
          'email': email,
          'phone': phone,
          'location': location,
          'coverLetter': coverLetter ?? '',
          'idDocumentUrl': idDocumentUrl ?? '',
        }),
      );
      if (response.statusCode != 200 && response.statusCode != 201) {
        final error = json.decode(response.body);
        throw Exception(error['error'] ?? 'Failed to submit application');
      }
    } catch (e) {
      throw Exception('Failed to submit application: $e');
    }
  }

  static Future<void> saveAuthToken(String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('auth_token', token);
    setAuthToken(token);
  }

  static Future<String?> loadAuthToken() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('auth_token');
    if (token != null) {
      setAuthToken(token);
    }
    return token;
  }

  static Future<void> clearAuthToken() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('auth_token');
    setAuthToken(null);
  }
}
